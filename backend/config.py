from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))

DATA_BASE_URL = "https://data.alpaca.markets"
DEFAULT_FEED = "iex"
DEFAULT_TRADING_ENDPOINT = "https://paper-api.alpaca.markets/v2"
DEFAULT_CORS_ORIGINS = (
    "http://127.0.0.1:5500,"
    "http://localhost:5500,"
    "http://127.0.0.1:5501,"
    "http://localhost:5501"
)


def alpaca_credentials() -> tuple[str, str]:
    key = (os.getenv("ALPACA_API_KEY") or "").strip()
    secret = (os.getenv("ALPACA_SECRET_KEY") or "").strip()
    return key, secret


def require_alpaca_credentials() -> tuple[str, str]:
    key, secret = alpaca_credentials()
    if not key or not secret:
        raise RuntimeError("API keys missing")
    return key, secret


def alpaca_headers() -> dict[str, str]:
    key, secret = require_alpaca_credentials()
    return {
        "APCA-API-KEY-ID": key,
        "APCA-API-SECRET-KEY": secret,
    }


def alpaca_feed() -> str:
    return (os.getenv("ALPACA_FEED") or DEFAULT_FEED).strip().lower() or DEFAULT_FEED


def trading_endpoint() -> str:
    endpoint = (os.getenv("ALPACA_ENDPOINT") or DEFAULT_TRADING_ENDPOINT).rstrip("/")
    if not endpoint.endswith("/v2"):
        endpoint += "/v2"
    return endpoint


def cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS).strip()
    if raw == "*":
        return ["*"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def source_label() -> str:
    return "Alpaca " + alpaca_feed().upper()


def live_cache_ttl_seconds() -> float:
    """FE polls every 60s — keep slightly shorter so refresh still sees new bars."""
    raw = os.getenv("LIVE_CACHE_TTL_SECONDS", "45")
    try:
        return max(0.0, float(raw))
    except ValueError:
        return 45.0


def calendar_cache_ttl_seconds() -> float:
    raw = os.getenv("CALENDAR_CACHE_TTL_SECONDS", "3600")
    try:
        return max(0.0, float(raw))
    except ValueError:
        return 3600.0


def replay_cache_ttl_seconds() -> float:
    raw = os.getenv("REPLAY_CACHE_TTL_SECONDS", "300")
    try:
        return max(0.0, float(raw))
    except ValueError:
        return 300.0
