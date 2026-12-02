from __future__ import annotations

from datetime import date, datetime

import httpx
from fastapi import HTTPException

from config import (
    DATA_BASE_URL,
    alpaca_feed,
    alpaca_headers,
    trading_endpoint,
)
from market_logic import ET


class AlpacaClient:
    def __init__(self, client: httpx.AsyncClient):
        self._client = client

    async def get_bars(
        self,
        symbols: list[str],
        start: datetime,
        end: datetime,
        timeframe: str,
    ) -> dict[str, list[dict]]:
        try:
            headers = alpaca_headers()
        except RuntimeError as exc:
            raise HTTPException(500, str(exc)) from exc

        params = {
            "symbols": ",".join(symbols),
            "timeframe": timeframe,
            "start": start.isoformat(),
            "end": end.isoformat(),
            "feed": alpaca_feed(),
            "adjustment": "raw",
            "limit": 10000,
        }
        result: dict[str, list[dict]] = {}

        while True:
            response = await self._client.get(
                f"{DATA_BASE_URL}/v2/stocks/bars",
                headers=headers,
                params=params,
            )
            if response.status_code != 200:
                raise HTTPException(502, "Alpaca data request failed")

            payload = response.json()
            for symbol, bars in (payload.get("bars") or {}).items():
                result.setdefault(symbol, []).extend(bars)

            token = payload.get("next_page_token")
            if not token:
                break
            params["page_token"] = token

        return result

    async def market_calendar(
        self,
        first: date,
        last: date,
    ) -> dict[date, tuple[datetime, datetime]]:
        try:
            headers = alpaca_headers()
        except RuntimeError as exc:
            raise HTTPException(500, str(exc)) from exc

        response = await self._client.get(
            trading_endpoint() + "/calendar",
            headers=headers,
            params={"start": first.isoformat(), "end": last.isoformat()},
        )
        if response.status_code != 200:
            raise HTTPException(502, "Alpaca calendar request failed")

        result: dict[date, tuple[datetime, datetime]] = {}
        for row in response.json():
            day = date.fromisoformat(row["date"])
            result[day] = tuple(
                datetime.fromisoformat(f"{day}T{row[key]}").replace(tzinfo=ET)
                for key in ("open", "close")
            )
        return result

    async def latest_bars(self, symbols: list[str]) -> dict:
        try:
            headers = alpaca_headers()
        except RuntimeError as exc:
            raise HTTPException(500, str(exc)) from exc

        response = await self._client.get(
            f"{DATA_BASE_URL}/v2/stocks/bars/latest",
            headers=headers,
            params={
                "symbols": ",".join(symbols),
                "feed": alpaca_feed(),
            },
        )
        if response.status_code != 200:
            raise HTTPException(502, "Alpaca API request failed")
        return response.json()
