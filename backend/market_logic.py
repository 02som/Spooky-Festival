from __future__ import annotations

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

ET = ZoneInfo("America/New_York")


def parse_bar_time(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(ET)


def pct_change(price: float, previous_close: float) -> float:
    if previous_close == 0:
        raise ValueError("previous close is zero")
    return round((price / previous_close - 1) * 100, 2)


def previous_closes(
    symbols: list[str],
    daily_bars: dict[str, list[dict]],
    before: date,
) -> dict[str, float]:
    closes: dict[str, float] = {}
    for symbol in symbols:
        bars = [
            bar
            for bar in daily_bars.get(symbol, [])
            if parse_bar_time(bar["t"]).date() < before
        ]
        if bars:
            closes[symbol] = float(bars[-1]["c"])
    return closes


def regular_session_closes(
    symbols: list[str],
    intraday_bars: dict[str, list[dict]],
    opening: datetime,
    closing: datetime,
    *,
    complete_before: datetime | None = None,
) -> dict[datetime, dict[str, float]]:
    observations: dict[datetime, dict[str, float]] = {}
    for symbol in symbols:
        for bar in intraday_bars.get(symbol, []):
            timestamp = parse_bar_time(bar["t"])
            if not opening <= timestamp < closing:
                continue
            if complete_before is not None and timestamp + timedelta(minutes=1) > complete_before:
                continue
            observations.setdefault(timestamp, {})[symbol] = float(bar["c"])
    return observations


def build_replay_frames(
    symbols: list[str],
    observations: dict[datetime, dict[str, float]],
    previous_close: dict[str, float],
    *,
    min_gap: timedelta = timedelta(hours=1),
) -> list[dict]:
    latest: dict[str, float] = {}
    frames: list[dict] = []
    last_sample: datetime | None = None

    for timestamp in sorted(observations):
        latest.update(observations[timestamp])
        if len(latest) != len(symbols):
            continue
        if last_sample is not None and timestamp - last_sample < min_gap:
            continue

        frames.append(
            {
                "t": timestamp.strftime("%H:%M"),
                "quotes": {
                    symbol: pct_change(latest[symbol], previous_close[symbol])
                    for symbol in symbols
                },
            }
        )
        last_sample = timestamp

    return frames


def latest_completed_bar(
    bars: list[dict],
    session: date,
    opening: datetime,
    closing: datetime,
    now: datetime,
) -> tuple[datetime, dict] | None:
    candidates: list[tuple[datetime, dict]] = []
    for bar in bars:
        timestamp = parse_bar_time(bar["t"])
        if timestamp.date() != session:
            continue
        if not opening <= timestamp < closing:
            continue
        if timestamp + timedelta(minutes=1) > now:
            continue
        candidates.append((timestamp, bar))
    if not candidates:
        return None
    return max(candidates, key=lambda item: item[0])


def sessions_with_completed_bars(
    bars_by_symbol: dict[str, list[dict]],
    calendar: dict[date, tuple[datetime, datetime]],
    now: datetime,
) -> set[date]:
    sessions: set[date] = set()
    for rows in bars_by_symbol.values():
        for bar in rows:
            timestamp = parse_bar_time(bar["t"])
            day = timestamp.date()
            if day not in calendar:
                continue
            opening, closing = calendar[day]
            if opening <= timestamp < closing and timestamp + timedelta(minutes=1) <= now:
                sessions.add(day)
    return sessions


def is_market_open(
    now: datetime,
    calendar: dict[date, tuple[datetime, datetime]],
) -> bool:
    day = now.date()
    if day not in calendar:
        return False
    opening, closing = calendar[day]
    return opening <= now < closing


def ticker_meta(symbols: list[str]) -> list[dict[str, str]]:
    return [{"ticker": symbol, "name": symbol} for symbol in symbols]


def choose_live_session(
    calendar: dict[date, tuple[datetime, datetime]],
    now: datetime,
) -> date | None:
    """Prefer today's session if it exists; otherwise the latest prior trading day."""
    candidates = sorted((day for day in calendar if day <= now.date()), reverse=True)
    return candidates[0] if candidates else None
