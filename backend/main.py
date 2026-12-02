from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from alpaca_client import AlpacaClient
from cache import AsyncTTLCache
from config import (
    calendar_cache_ttl_seconds,
    cors_origins,
    live_cache_ttl_seconds,
    replay_cache_ttl_seconds,
    source_label,
)

ROOT = Path(__file__).resolve().parents[1]
from market_logic import (
    ET,
    build_replay_frames,
    is_market_open,
    latest_completed_bar,
    pct_change,
    previous_closes,
    regular_session_closes,
    sessions_with_completed_bars,
    ticker_meta,
)
from sectors import SECTORS


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with httpx.AsyncClient(timeout=30.0) as client:
        app.state.http = client
        app.state.alpaca = AlpacaClient(client)
        app.state.cache = AsyncTTLCache()
        yield


app = FastAPI(title="Spooky Festival API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)


def alpaca(request: Request) -> AlpacaClient:
    return request.app.state.alpaca


def cache(request: Request) -> AsyncTTLCache:
    return request.app.state.cache


async def cached_calendar(
    request: Request,
    first: date,
    last: date,
) -> dict[date, tuple[datetime, datetime]]:
    ttl = calendar_cache_ttl_seconds()
    if ttl <= 0:
        return await alpaca(request).market_calendar(first, last)

    async def factory():
        return await alpaca(request).market_calendar(first, last)

    return await cache(request).get_or_set(
        ("calendar", first.isoformat(), last.isoformat()),
        ttl,
        factory,
    )


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/test")
async def test(request: Request):
    return await alpaca(request).latest_bars(["AAPL", "NVDA", "MSFT"])


@app.get("/api/sectors")
def get_sectors():
    return SECTORS


@app.get("/api/replay")
async def replay(
    request: Request,
    trading_date: date,
    sector: str = "tech",
):
    if sector not in SECTORS:
        raise HTTPException(400, "Invalid sector")

    ttl = replay_cache_ttl_seconds()

    async def factory():
        return await _build_replay(request, trading_date, sector)

    if ttl <= 0:
        return await factory()

    return await cache(request).get_or_set(
        ("replay", trading_date.isoformat(), sector),
        ttl,
        factory,
    )


async def _build_replay(request: Request, trading_date: date, sector: str) -> dict:
    symbols = SECTORS[sector]
    client = alpaca(request)
    start = datetime.combine(trading_date, datetime.min.time(), tzinfo=ET)

    calendar = await cached_calendar(request, trading_date, trading_date)
    if trading_date not in calendar:
        raise HTTPException(404, "Market closed on this date")

    opening, closing = calendar[trading_date]

    # Daily + intraday in parallel — biggest replay latency win.
    daily, intraday = await asyncio.gather(
        client.get_bars(symbols, start - timedelta(days=14), opening, "1Day"),
        client.get_bars(symbols, start, start + timedelta(days=1), "1Min"),
    )

    closes = previous_closes(symbols, daily, trading_date)
    if len(closes) != len(symbols):
        missing = [symbol for symbol in symbols if symbol not in closes]
        raise HTTPException(422, "Missing previous close data: " + ", ".join(missing))

    observations = regular_session_closes(symbols, intraday, opening, closing)
    frames = build_replay_frames(symbols, observations, closes)
    if not frames:
        raise HTTPException(404, "No market data for this date")

    return {
        "meta": {
            "date": trading_date.isoformat(),
            "sector": sector,
            "source": source_label(),
            "tickers": ticker_meta(symbols),
        },
        "frames": frames,
    }


@app.get("/api/live")
async def live(request: Request, sector: str = "tech"):
    if sector not in SECTORS:
        raise HTTPException(400, "Invalid sector")

    ttl = live_cache_ttl_seconds()

    async def factory():
        return await _build_live(request, sector)

    if ttl <= 0:
        return await factory()

    return await cache(request).get_or_set(("live", sector), ttl, factory)


async def _build_live(request: Request, sector: str) -> dict:
    symbols = SECTORS[sector]
    client = alpaca(request)
    now = datetime.now(ET)

    calendar = await cached_calendar(
        request,
        now.date() - timedelta(days=10),
        now.date(),
    )
    if not calendar:
        raise HTTPException(404, "No recent session data")

    session = None
    session_bars: dict[str, list[dict]] = {}

    # Newest trading days first. Skip today's empty pre-open window.
    for candidate in sorted((day for day in calendar if day <= now.date()), reverse=True):
        opening, closing = calendar[candidate]
        if candidate == now.date() and now < opening:
            continue

        day_start = datetime.combine(candidate, datetime.min.time(), tzinfo=ET)
        end = min(now, closing + timedelta(minutes=1))
        if end <= day_start:
            continue

        bars = await client.get_bars(symbols, day_start, end, "1Min")
        if any(
            latest_completed_bar(bars.get(symbol, []), candidate, opening, closing, now)
            for symbol in symbols
        ):
            session = candidate
            session_bars = bars
            break

    if session is None:
        lookback_start = datetime.combine(
            now.date() - timedelta(days=7),
            datetime.min.time(),
            tzinfo=ET,
        )
        session_bars = await client.get_bars(symbols, lookback_start, now, "1Min")
        sessions = sessions_with_completed_bars(session_bars, calendar, now)
        if not sessions:
            raise HTTPException(404, "No recent session data")
        session = max(sessions)

    opening, closing = calendar[session]
    boundary = datetime.combine(session, datetime.min.time(), tzinfo=ET)
    daily = await client.get_bars(
        symbols,
        boundary - timedelta(days=14),
        opening,
        "1Day",
    )
    closes = previous_closes(symbols, daily, session)
    quotes: dict[str, float] = {}
    times: dict[str, str] = {}

    for symbol in symbols:
        if symbol not in closes:
            raise HTTPException(422, "Missing session data for " + symbol)
        picked = latest_completed_bar(
            session_bars.get(symbol, []),
            session,
            opening,
            closing,
            now,
        )
        if picked is None:
            raise HTTPException(422, "Missing session data for " + symbol)
        timestamp, bar = picked
        try:
            quotes[symbol] = pct_change(float(bar["c"]), closes[symbol])
        except ValueError as exc:
            raise HTTPException(422, f"Invalid price data for {symbol}") from exc
        times[symbol] = (timestamp + timedelta(minutes=1)).isoformat()

    latest = max(times.values())
    return {
        "meta": {
            "date": session.isoformat(),
            "sector": sector,
            "source": source_label(),
            "tickers": ticker_meta(symbols),
        },
        "frames": [
            {
                "t": datetime.fromisoformat(latest).strftime("%H:%M"),
                "timestamp": latest,
                "quotes": quotes,
                "quote_times": times,
            }
        ],
        "session_is_today": session == now.date(),
        "market_open": is_market_open(now, calendar),
        "session_close": closing.isoformat(),
    }


@app.get("/")
def index():
    return FileResponse(ROOT / "index.html")


app.mount("/css", StaticFiles(directory=ROOT / "css"), name="css")
app.mount("/js", StaticFiles(directory=ROOT / "js"), name="js")
app.mount("/assets", StaticFiles(directory=ROOT / "assets"), name="assets")
app.mount("/data", StaticFiles(directory=ROOT / "data"), name="data")
