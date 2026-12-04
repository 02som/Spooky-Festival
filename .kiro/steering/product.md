# Spooky Festival — Market of the Undead

Halloween-themed market visualization for Kiroween 2026 (Costume Contest).

## Product intent

Turn relative stock performance into a zombie survival scene: falling names become infected, the worst performer is the boss, and recoveries get a vaccine/rescue beat.

## Modes

- Historical Replay — bundled datasets under `data/`
- Custom Replay — Alpaca bars for a chosen session/sector via FastAPI
- Live Market — latest completed regular-session quotes, refreshed every 60s

## Stack

HTML/CSS/Canvas frontend, FastAPI + httpx backend, Alpaca Market Data (IEX), adaptive BGM streamed from Cloudflare R2.

## Detailed behavior contracts

The mechanics below are implemented and should be treated as invariants — read the
relevant file before changing `js/app.js`, `js/audio.js`, or the sector/date config
that feeds them:

- `.kiro/steering/market-and-zombie-states.md` — how a quote turns into a state (human/safe/neutral/zombie/cursed/boss)
- `.kiro/steering/chase-and-bite.md` — the boss chase/bite/transform cinematic
- `.kiro/steering/helicopter-rescue.md` — the vaccine/airlift recovery cinematic
- `.kiro/steering/witching-day.md` — quad-witching date list and its visual/audio overrides
- `.kiro/steering/audio-bgm.md` — adaptive soundtrack, hosted off-repo on Cloudflare R2
