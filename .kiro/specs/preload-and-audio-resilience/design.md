# Design: Preload cleanup and audio resilience

## Overview

Two small, isolated edits.

| Change | File | Size |
|---|---|---|
| Delete the unused name-image preload | `js/app.js` (one contiguous block, currently lines 172-179) | ~8 lines removed |
| Make the soundtrack degrade gracefully | `js/audio.js` | +91 / -32 lines in a 70-line file (estimated 40-60 before implementing), no new files, no restructure |

`audio.js` is a self-contained module. `app.js` only talks to it through
`soundtrack.update/setPlaying/unlock`, so the animation code does not need to change.

## Change 1: remove the name preload (`js/app.js`)

Delete this block (and its blank line) after `drawAsset(...)`:

```js
const nameGroups = {...};
const nameTickers = [...];
const nameImages = {};
await Promise.all(Object.entries(nameGroups)...);
```

Checked: `nameImages`, `nameGroups` and `nameTickers` appear nowhere else in `js/`,
`css/` or `index.html`. `loadImage` and `loadFrames` stay, since characters and effects
use them. The `await` removed here is a separate wave that runs after the character
load, so removal shortens the sequential load chain by one round trip.

## Change 2: audio resilience (`js/audio.js`)

### Why not something bigger

| Option | Verdict |
|---|---|
| Patch the current `HTMLAudioElement` code (chosen) | Small, isolated, matches existing structure and steering |
| Rewrite with Web Audio (`GainNode`, decoded buffers) | Fixes iOS fades properly, but is a rewrite with more memory and new failure modes. Wrong risk for a one-day deadline |
| Preload all five tracks | More requests through the rate-limited `r2.dev` host. Worse for the failure case |
| Bring back local mp3 files as fallback | Forbidden by `audio-bgm.md` |

### New module state

```js
const STALL_MS = 8000;        // give up on a track that has not started
const BROKEN_MS = 30000;      // how long a failed track is skipped
const STALE_PAUSE_MS = 3000;  // force-pause leftovers after a crossfade
const broken = new Map();     // name -> timestamp when it may be retried
const started = new Set();    // tracks whose play() has resolved
let readyAt = 0;              // when the current active track started playing (0 = not yet)
const canFade = (() => { const t = new Audio(); t.volume = .5; return t.volume === .5; })();
```

### Selecting a usable track

`names` is already ordered by intensity, so the fallback needs no extra table:

```js
const usable = n => (broken.get(n) ?? 0) <= performance.now();
function pick(want) {
  const i = names.indexOf(want);
  return names.filter(usable)
    .sort((a, b) => Math.abs(names.indexOf(a) - i) - Math.abs(names.indexOf(b) - i))[0] ?? null;
}
```

`sync()` calls `pick(desired)` instead of using `desired` directly. `null` means all
tracks are unavailable, which triggers the existing `failed` path.

### Failure and stall handling in `start(name)`

```text
start(name)
  set src if missing, add to pending
  stall timer (8 s) -> fail(name)
  play().then   -> clear timer, started.add(name), if still active: readyAt = now
        .catch  -> clear timer, if err.name !== 'AbortError': fail(name)
        .finally-> pending.delete(name)

fail(name)
  broken.set(name, now + 30 s); started.delete(name)
  el.pause(); el.removeAttribute('src'); el.load()   // drop request + error state
  sync()                                              // re-pick, may fall back
```

`AbortError` is ignored because our own `pause()` calls (fade loop, `sync`) cause it.
`removeAttribute('src')` plus `load()` is what makes a later retry hit the network
again. Without it a media element that errored usually does not refetch on `play()`.
**This is expected behavior, not yet tested here. See the verification task.**

```mermaid
flowchart TD
    A[desired track changes] --> B{pick: nearest usable track}
    B -- none --> F[AUDIO UNAVAILABLE · RETRY]
    B -- track --> C[start track, outgoing keeps playing]
    C -- play resolves --> D[readyAt = now, crossfade begins]
    C -- reject or 8 s stall --> E[mark broken 30 s, reset element]
    E --> B
    F -- toggle click --> G[clear broken, re-request]
    G --> B
```

### Crossfade rules (fade loop)

Target volume per track, replacing the current one-line rule:

- **Active track:** `.20` (`.07` while inspecting), as today.
- **Other tracks while the active one has not started** (`readyAt === 0`): hold current
  volume. This removes the dead air while R2 responds, and means a failed load costs
  nothing.
- **Other tracks after the active one started:** target `0`. The loudest one fades at
  the normal rate. All others fade at 4× speed (`step * 4`).
- **Stale cap:** if `readyAt` is set, a non-active track is unpaused, and
  `now - readyAt > STALE_PAUSE_MS`, call `pause()`.
- **No volume control (`!canFade`):** pause non-active tracks as soon as `readyAt` is set.

The fade step (`.20 * dt / 1500`), the `.20` / `.07` levels and the 1200 ms hysteresis
are not touched.

`readyAt` is reset to `0` when `active` changes to a track that is not already playing.
If the new active track is already playing (it was still fading out), set it to `now`.

### Exception safety

Wrap the bodies of `soundtrack.update`, `setPlaying` and the fade loop in `try/catch` with
`console.warn` (`unlock` is a single assignment and was left alone). `update` runs inside `render()`, and `tick()` re-schedules itself only
after `render()` returns, so an uncaught audio error would freeze every animation.

### Status label

`display()` gains one case: `LOADING…` when sound is enabled and playing but
`readyAt === 0`. All other strings stay as they are.

## Error handling summary

| Situation | Result |
|---|---|
| One track 404s or is blocked | That track skipped 30 s. Nearest other track plays. Sim unaffected |
| Slow connection | Old track keeps playing, label `LOADING…`. After 8 s the track is treated as failed |
| Offline from the start | All tracks fail in turn, then `AUDIO UNAVAILABLE · RETRY`. Retry re-requests |
| State flips A→B→C quickly | Only the loudest outgoing track fades normally. Extras fade 4× faster and are force-paused after 3 s |
| iOS Safari (volume not settable) | No smooth fade. Old track is paused once the new one starts. No pile-up |
| Exception in audio code | Caught and logged. Animation loop continues |

## Known risks (not fixed by this spec)

- **`r2.dev` is rate limited.** Cloudflare documents the public `r2.dev` URL as intended
  for development, with a variable rate limit
  ([R2 limits](https://developers.cloudflare.com/r2/platform/limits/)). If many judges
  open the app at once, tracks may fail. The spec makes that quiet, not impossible.
  Attaching a custom domain to the bucket is the real fix and only needs
  `SPOOKY_AUDIO_BASE` in `js/config.js` to change.
- **iOS Safari ignores `volume` writes** (it reads back `1`;
  [discussion](https://stackoverflow.com/questions/72861253/how-do-i-detect-if-a-browser-does-not-support-changing-html-audio-volume)).
  This design only prevents tracks piling up there. It has not been tested on a device.
- A stall in the middle of playback (after the track has started) is left to the
  browser's own buffering.

## Verification approach

The repo has no JS test harness. The planned approach was manual checks in Chrome
DevTools (*Network → Request blocking*, *Offline/Slow 3G*, *More tools → Media*). In
the end the same scenarios were run by throwaway scripts in real Chrome with a simulated
R2 host, kept outside the repo. The results are in `tasks.md`, under "Implementation notes".
