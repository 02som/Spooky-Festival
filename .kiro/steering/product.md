# Spooky Festival — Market of the Undead

Halloween-themed market visualization for Kiroween 2026 (Costume Contest).

## Product intent

Turn relative stock performance into a zombie survival scene: falling names become infected, the worst performer is the boss, and recoveries get a vaccine/rescue beat.

## Modes

- Historical Replay — bundled datasets under `data/`
- Custom Replay — Alpaca bars for a chosen session/sector via FastAPI
- Live Market — latest completed regular-session quotes, refreshed every 60s

## Stack

HTML/CSS/Canvas frontend, FastAPI + httpx backend, Alpaca Market Data (IEX).
