# Adaptive BGM

Source of truth: `js/audio.js`, `js/config.js`, `README.md` ("Music Credits").

## Hosting — audio files are NOT in this git repo

```js
// js/config.js
window.SPOOKY_AUDIO_BASE = 'https://pub-ba034c7d08b740fab8c2a8852d3b1563.r2.dev';
```

The five `.mp3` tracks are hosted on a public Cloudflare R2 bucket, referenced only by
this URL. `js/audio.js` defaults to `window.SPOOKY_AUDIO_BASE || './assets/audio'`,
but **there is no `assets/audio/` folder in this repository** — the local fallback
path is non-functional today. Treat R2 as the only real source.

**Do not re-add `.mp3`/audio binaries to `assets/` or anywhere else in the git repo.**
That was a deliberate decision to keep large binaries off GitHub. If the R2 bucket
URL ever changes, update `window.SPOOKY_AUDIO_BASE` in `js/config.js` only — don't
restore a committed local copy as a "fix".

## Tracks and licensing

Five named tracks, loaded lazily as `${base}/${name}.mp3`:

| Name | Role | Pixabay source (see README Music Credits) |
|---|---|---|
| `peaceful` | No infected stocks | Quirky Children Music |
| `calm` | Infected, below half the sector | Quirky |
| `warning` | Infected, at/above half the sector | Halloween Quirky |
| `danger` | Active chase (bite cinematic or boss pair panic) | Quirky Halloween |
| `witch` | Witching day, unconditional | Adventures of a Rag Doll in the Afterlife |

All current tracks are Pixabay Content License and are **excluded from this
project's MIT License** per the README. Any replacement or additional track must:
- keep (or add) a matching entry in README → "Music Credits"
- stay off the git repo itself — upload to the same R2 bucket (or update
  `SPOOKY_AUDIO_BASE` if the bucket changes) rather than committing the file

## State → track mapping (`soundtrack.update`)

```js
const next = state.witch ? 'witch'
  : state.chasing ? 'danger'
  : !state.infected ? 'peaceful'
  : state.infected >= state.total / 2 ? 'warning'
  : 'calm';
```

Priority order, highest first: **witching day** → **active chase** → infection ratio
(`peaceful` / `warning` / `calm`). `state.chasing` is `phase !== 'run' || pairPanic > 0`
from the render loop — i.e. any bite cinematic or boss-pair pursuit, not just an
active bite.

### Hysteresis (avoids flapping between `calm`/`warning` as stocks cross 0%)

A candidate state only becomes the committed `desired` state once it has been stable
for **1200ms**, *unless* the new candidate is `danger` or `witch` (those apply
instantly), or playback isn't currently running (also instant). Don't remove this
debounce without expecting audible flicker when a sector hovers near the 50%-infected
line.

## Playback gating

Sound only plays when **all** of these are true:
- `enabled` — user has clicked the `#soundToggle` button (browser autoplay policies
  require an explicit gesture; there is no auto-start).
- `playing` — the sim's play/pause state (`soundtrack.setPlaying`, called from the
  main `setPlaying`).
- `unlocked` — set by either the sound toggle or the first click of `#play`.

A single failed track no longer turns sound off — see "Failure handling" below.
`AUDIO UNAVAILABLE · RETRY` appears only when **every** track is unavailable; the
sound button then shows OFF, and clicking it again clears all failure marks and
re-requests tracks from the network.

While sound is on and the sim is playing but no track has started yet, `#soundStatus`
reads `LOADING…`.

## Crossfade

- Fade step is `.20 * dt / 1500` per animation frame (about 1.3–1.5 s for 0 → `.20`).
- The **active** track's target is `.20` (`.07` while the inspect panel is open), but
  only once its `play()` has resolved (`readyAt`). Before that its target is `0`.
- **Switching tracks fades.** Pausing the sim or turning sound off does **not**: `sync()`
  calls `pause()` on every track immediately (a hard cut). Resuming restarts the track
  at whatever volume the element still has. This is the shipped behavior; don't
  describe it as a fade.
- **Outgoing tracks are held** at their current volume while the incoming track is still
  loading, so a slow R2 response never produces silence. The crossfade starts when the
  incoming track's `play()` resolves.
- After that, the loudest outgoing track fades at the normal rate. Any other non-active
  track fades 4× faster, and is force-paused if still playing 3 s (`STALE_PAUSE_MS`)
  after the incoming track started. A non-active track at volume `0` is paused.
- `canFade` is detected once (`volume` writes stick). On iOS Safari they don't, so
  outgoing tracks are paused as soon as the incoming one has started instead of
  waiting for a volume of `0` that can never be reached. This path is tested with a
  simulated read-only `volume`, not on a real iOS device.

## Failure handling (R2 is a rate-limited `r2.dev` host and can fail)

- A track counts as failed when `play()` rejects with anything other than `AbortError`
  (that one comes from our own `pause()`), or when it has not started within
  `STALL_MS` = 8 s.
- A failed track is marked in `broken` for `BROKEN_MS` = 30 s, its `src` is removed and
  `load()` is called (`fail()`), so a later retry makes a real network request.
- Track **selection** is unchanged (witch → chase → infection ratio). Only the final
  choice falls back: `pick(desired)` returns the nearest usable track on the scale
  `peaceful, calm, warning, danger, witch`; ties go to the calmer one. `null` means all
  five failed → `AUDIO UNAVAILABLE · RETRY`.
- `soundtrack.update`, `setPlaying` and the fade loop catch and `console.warn` their own
  errors. `update()` runs inside `render()`, and `tick()` re-schedules itself only after
  `render()` returns, so an uncaught audio error would freeze every animation.

## Do not break

- Keep `witch` as the top-priority branch in `soundtrack.update` — see
  `witching-day.md`.
- Don't bypass the 1200ms hysteresis for the `calm`/`warning`/`peaceful` branches.
- Don't assume `./assets/audio` works as a fallback — it's dead code today, not a
  tested offline mode.
- Audio errors must never reach `render()` or `tick()`. Keep the `try/catch` in the
  exported `soundtrack` methods and in `fade()`.
- Keep `removeAttribute('src')` + `load()` in `fail()`. Without them a retry can reuse
  the failed element and never hit the network.
- Don't pause a track with a pending `play()` and then treat the rejection as a
  failure: `AbortError` must stay ignored.
- Don't start fading the outgoing track before the incoming one has started, or slow
  loads will produce silent gaps again.
