import os
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException

load_dotenv(Path(__file__).with_name(".env"))

app = FastAPI(title="Spooky Festival API")

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"]
)

BASE_URL = "https://data.alpaca.markets"


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/test")
async def test():
    key = os.getenv("ALPACA_API_KEY")
    secret = os.getenv("ALPACA_SECRET_KEY")

    if not key or not secret:
        raise HTTPException(500, "API keys missing")

    headers = {
        "APCA-API-KEY-ID": key,
        "APCA-API-SECRET-KEY": secret
    }

    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.get(
            f"{BASE_URL}/v2/stocks/bars/latest",
            headers=headers,
            params={
                "symbols": "AAPL,NVDA,MSFT",
                "feed": os.getenv("ALPACA_FEED", "iex")
            }
        )

    if response.status_code != 200:
        raise HTTPException(
            response.status_code,
            "Alpaca API request failed"
        )

    return response.json()

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

ET = ZoneInfo("America/New_York")

SECTORS = {
    "tech": ["AAPL", "MSFT", "GOOGL", "META", "AMZN", "NVDA", "TSLA", "NFLX"],
    "semiconductors": ["NVDA", "AMD", "INTC", "AVGO", "QCOM", "MU", "ARM", "AMAT"],
    "software": ["ADBE", "CRM", "ORCL", "WDAY", "NOW", "PLTR", "SNOW", "INTU"],
    "banks": ["JPM", "BAC", "WFC", "C", "GS", "MS", "USB", "PNC"],
    "energy": ["XOM", "CVX", "COP", "SLB", "OXY", "EOG", "MPC", "VLO"]
}


@app.get("/api/sectors")
def get_sectors():
    return SECTORS


async def get_bars(symbols, start, end, timeframe):
    headers = {
        "APCA-API-KEY-ID": os.getenv("ALPACA_API_KEY", ""),
        "APCA-API-SECRET-KEY": os.getenv("ALPACA_SECRET_KEY", "")
    }

    params = {
        "symbols": ",".join(symbols),
        "timeframe": timeframe,
        "start": start.isoformat(),
        "end": end.isoformat(),
        "feed": os.getenv("ALPACA_FEED", "iex"),
        "adjustment": "raw",
        "limit": 10000
    }

    result = {}

    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            response = await client.get(
                f"{BASE_URL}/v2/stocks/bars",
                headers=headers,
                params=params
            )

            if response.status_code != 200:
                raise HTTPException(
                    response.status_code,
                    "Alpaca data request failed"
                )

            data = response.json()

            for symbol, bars in (data.get("bars") or {}).items():
                result.setdefault(symbol, []).extend(bars)

            token = data.get("next_page_token")

            if not token:
                break

            params["page_token"] = token

    return result


async def market_calendar(first, last):
    endpoint = os.getenv("ALPACA_ENDPOINT", "https://paper-api.alpaca.markets/v2").rstrip("/")
    if not endpoint.endswith("/v2"):
        endpoint += "/v2"
    headers = {"APCA-API-KEY-ID": os.getenv("ALPACA_API_KEY", ""),
               "APCA-API-SECRET-KEY": os.getenv("ALPACA_SECRET_KEY", "")}
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.get(endpoint + "/calendar", headers=headers,
                                    params={"start": first.isoformat(), "end": last.isoformat()})
    if response.status_code != 200:
        raise HTTPException(502, "Alpaca calendar request failed")
    result = {}
    for row in response.json():
        day = date.fromisoformat(row["date"])
        result[day] = tuple(datetime.fromisoformat(f"{day}T{row[k]}").replace(tzinfo=ET) for k in ("open", "close"))
    return result


@app.get("/api/replay")
async def replay(trading_date: date, sector: str = "tech"):

    if sector not in SECTORS:
        raise HTTPException(400, "Invalid sector")

    symbols = SECTORS[sector]

    start = datetime.combine(
        trading_date,
        datetime.min.time(),
        tzinfo=ET
    )

    calendar = await market_calendar(trading_date, trading_date)
    if trading_date not in calendar:
        raise HTTPException(404, "Market closed on this date")
    opening, closing = calendar[trading_date]
    end = start + timedelta(days=1)

    daily = await get_bars(
        symbols,
        start - timedelta(days=14),
        start,
        "1Day"
    )

    intraday = await get_bars(
        symbols,
        start,
        end,
        "1Min"
    )

    previous_close = {}

    for symbol in symbols:
        bars = [b for b in daily.get(symbol, [])
                if datetime.fromisoformat(b["t"].replace("Z", "+00:00")).astimezone(ET).date() < trading_date]

        if bars:
            previous_close[symbol] = bars[-1]["c"]

    if len(previous_close) != len(symbols):
        raise HTTPException(422, "Missing previous close data")

    observations = {}

    for symbol in symbols:
        for bar in intraday.get(symbol, []):
            timestamp = datetime.fromisoformat(
                bar["t"].replace("Z", "+00:00")
            ).astimezone(ET)

            if not opening <= timestamp < closing:
                continue

            observations.setdefault(timestamp, {})[symbol] = bar["c"]

    latest = {}
    frames = []
    last_sample = None

    for timestamp in sorted(observations):
        latest.update(observations[timestamp])

        if len(latest) != len(symbols):
            continue

        if last_sample is not None:
            if timestamp - last_sample < timedelta(hours=1):
                continue

        quotes = {
            symbol: round(
                (latest[symbol] / previous_close[symbol] - 1) * 100,
                2
            )
            for symbol in symbols
        }

        frames.append({
            "t": timestamp.strftime("%H:%M"),
            "quotes": quotes
        })

        last_sample = timestamp

    if not frames:
        raise HTTPException(
            404,
            "No market data for this date"
        )

    return {
        "meta": {
            "date": trading_date.isoformat(),
            "sector": sector,
            "source": "Alpaca " + os.getenv("ALPACA_FEED", "iex").upper(),
            "tickers": [
                {"ticker": symbol, "name": symbol}
                for symbol in symbols
            ]
        },
        "frames": frames
    }

@app.get("/api/live")
async def live(sector: str = "tech"):
    if sector not in SECTORS:
        raise HTTPException(400, "Invalid sector")
    now = datetime.now(ET)
    start = datetime.combine(now.date(), datetime.min.time(), tzinfo=ET)
    calendar = await market_calendar(now.date() - timedelta(days=7), now.date())
    # Find the latest session with actual regular-session observations.
    bars = await get_bars(SECTORS[sector], start - timedelta(days=7), now, "1Min")
    sessions = set()
    for rows in bars.values():
        for b in rows:
            t = datetime.fromisoformat(b["t"].replace("Z", "+00:00")).astimezone(ET)
            if t.date() in calendar and calendar[t.date()][0] <= t < calendar[t.date()][1] and t + timedelta(minutes=1) <= now:
                sessions.add(t.date())
    if not sessions:
        raise HTTPException(404, "No recent session data")
    session = max(sessions)
    boundary = datetime.combine(session, datetime.min.time(), tzinfo=ET)
    daily = await get_bars(SECTORS[sector], boundary-timedelta(days=14), boundary, "1Day")
    quotes, times = {}, {}
    for symbol in SECTORS[sector]:
        previous = [b for b in daily.get(symbol, []) if datetime.fromisoformat(b["t"].replace("Z", "+00:00")).astimezone(ET).date() < session]
        candidates = []
        for b in bars.get(symbol, []):
            t = datetime.fromisoformat(b["t"].replace("Z", "+00:00")).astimezone(ET)
            if t.date() == session and calendar[session][0] <= t < calendar[session][1] and t+timedelta(minutes=1) <= now:
                candidates.append((t,b))
        if not previous or not candidates:
            raise HTTPException(422, "Missing session data for " + symbol)
        t,b = max(candidates,key=lambda item:item[0])
        quotes[symbol] = round((b["c"]/previous[-1]["c"]-1)*100,2)
        times[symbol] = (t+timedelta(minutes=1)).isoformat()
    latest = max(times.values())
    return {"meta":{"date":session.isoformat(),"sector":sector,"source":"Alpaca "+os.getenv("ALPACA_FEED","iex").upper(),"tickers":[{"ticker":s,"name":s} for s in SECTORS[sector]]},"frames":[{"t":datetime.fromisoformat(latest).strftime("%H:%M"),"timestamp":latest,"quotes":quotes,"quote_times":times}],"session_is_today":session==now.date(),"market_open":now.date() in calendar and calendar[now.date()][0] <= now < calendar[now.date()][1],"session_close":calendar[session][1].isoformat()}
