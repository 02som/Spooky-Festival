# Tasks: Preload cleanup and audio resilience

Do these in order. Each top-level task is independently shippable, so you can stop
after any of them. Tasks 1-2 are the safest. Commit after each so a bad step is one
`git revert` away. Do not touch animation code (see Requirement 4).

Status: tasks 1-6 implemented and verified (see "Implementation notes" at the bottom).
Task 7 is optional and outside the codebase. Nothing has been committed.

- [x] 1. Remove the unused name-image preload (`js/app.js`)
  - [x] 1.1 Record a baseline: DevTools → Network, hard reload, note the total request
        count, the number of requests to `assets/name/` (expect 38), and when the first
        frame appears.
  - [x] 1.2 Delete `nameGroups`, `nameTickers`, `nameImages` and the following
        `await Promise.all(...)` block. Change nothing else in the file.
  - [x] 1.3 Search `js/` for `nameImages|nameGroups|nameTickers`. Expect no matches.
  - [x] 1.4 Reload in Historical, Custom and Live mode. Expect zero requests to
        `assets/name/`, no new console errors, and sprites, effects and backgrounds all
        drawn.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 4.1_

- [x] 2. Make audio exception-safe (`js/audio.js`)
  - [x] 2.1 Wrap the bodies of `soundtrack.update`, `setPlaying` and `unlock` in
        `try/catch` that calls `console.warn`. (`unlock` was left alone: it is a single
        assignment and cannot throw. The fade loop got the same guard instead.)
  - [x] 2.2 Add the one-time `canFade` check (writes to `volume` stick).
  - _Requirements: 2.7, 3.3, 4.2_

- [x] 3. Per-track failure handling (`js/audio.js`)
  - [x] 3.1 Add `STALL_MS`, `BROKEN_MS`, the `broken` map, `usable()` and `pick()`.
  - [x] 3.2 In `start()`: add the 8 s stall timer, ignore `AbortError`, and call a new
        `fail(name)` for other rejections and stalls. `fail()` marks the track broken,
        pauses it, removes `src`, calls `load()`, then `sync()`.
  - [x] 3.3 In `sync()`: use `pick(desired)`. When it returns `null`, set the existing
        `failed` state (sound off, `AUDIO UNAVAILABLE · RETRY`).
  - [x] 3.4 In the toggle click handler: `broken.clear()` before `sync()`, so retry
        re-requests every track.
  - [x] 3.5 In `display()`: show `LOADING…` while sound is on, playing and nothing has
        started.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.6_

- [x] 4. Crossfade safety (`js/audio.js`)
  - [x] 4.1 Add `started` and `readyAt`. Set `readyAt` when the active track's `play()`
        resolves, or immediately if it was already playing. Reset it to `0` when
        switching to a track that is not playing.
  - [x] 4.2 Fade loop: hold non-active tracks at their current volume while
        `readyAt === 0`.
  - [x] 4.3 Fade loop: after `readyAt`, fade the loudest outgoing track normally and any
        other non-active track at 4× step.
  - [x] 4.4 Fade loop: force-pause non-active tracks when `now - readyAt > STALE_PAUSE_MS`,
        and immediately after `readyAt` when `!canFade`.
  - [x] 4.5 Leave unchanged: the hysteresis block in `update()`, the `.20` / `.07`
        levels, the base fade step, and the hard pause in `sync()` for pause / sound-off.
  - _Requirements: 2.5, 3.1, 3.2, 3.3, 3.4_

- [x] 5. Verification (automated in real Chrome instead of by hand in DevTools)
  - [x] 5.1 **Blocked track** (`danger.mp3` returns 404): nearest track plays, no
        `AUDIO UNAVAILABLE`, no silent gap, the track is requested once.
  - [x] 5.2 **Offline at start**: label becomes `AUDIO UNAVAILABLE · RETRY` after all five
        tracks fail, no retry storm, sim still running. After the network returns,
        clicking the toggle makes a fresh request and plays. This confirmed the
        reset-on-retry design.
  - [x] 5.3 **Slow load** (3 s response): the old track stays at volume 0.20 for the
        whole load, then crossfades. No silent gap.
  - [x] 5.4 **Rapid flips**: at most 2 tracks audible, everything settles to one track.
  - [x] 5.5 **Animation spot check**: 72 screenshots across two witching-day replays
        (bites + rescues) and one normal-day replay are pixel-identical to the old build.
  - [x] 5.6 **Unchanged audio**: track mapping, 1200 ms hysteresis, instant
        danger/witch, 0.20 / 0.07 volumes, pause, resume and sound-off all behave as before.
  - _Requirements: 1.1, 2.1-2.7, 3.1-3.4, 4.1-4.3_

- [x] 6. Update steering (`.kiro/steering/audio-bgm.md`)
  - [x] 6.1 Correct the Crossfade section: pausing the sim or turning sound off cuts
        audio immediately (`sync()`); only track *switches* fade.
  - [x] 6.2 Add a "Failure handling" section: `broken` / 30 s, 8 s stall, nearest-track
        fallback, hold-until-ready, 4× extras, 3 s stale pause, `canFade`, and the
        exception-safety rule.
  - [x] 6.3 Add to "Do not break": audio errors must never propagate to `render()`, and
        don't remove `removeAttribute('src')` + `load()` from the failure path.
  - _Requirements: 4.4_

- [ ] 7. (Optional, outside the codebase) Replace the `r2.dev` URL
  - [ ] 7.1 In Cloudflare, attach a custom domain to the audio bucket.
  - [ ] 7.2 Change only `window.SPOOKY_AUDIO_BASE` in `js/config.js`, then re-run 5.2.
  - Not required for submission. Recommended if the app will be opened by many people
    at once, since `r2.dev` is rate limited.

## Implementation notes

Differences from the design, all small:

- The **active** track's target volume is `0` until its `play()` has resolved, so the
  new track fades in only once it is actually playing. The design implied this but did
  not say it.
- A non-active track at volume `0` is paused immediately, including one whose request
  is still pending. That cancels a load nobody wants any more.
- `soundtrack.unlock()` is not wrapped in `try/catch` (see 2.1).

Measured against the previous build (same scenarios, real Chrome, simulated R2):

| Scenario | Before | After |
|---|---|---|
| Name-image requests on load | 38 | 0 |
| R2 unreachable, then network returns, click retry | no new request, stays `AUDIO UNAVAILABLE` | new request, music plays |
| One track returns 404 | all sound off | nearest track plays |
| A track hangs forever | silent for 89% of samples, then nothing | never silent, falls back after 8 s |
| Track takes 3 s to load | silent gap (45 samples) | no gap, old track holds at 0.20 |
| `volume` locked (iOS-like) | 4 tracks play at once | 1 track |
| Audio error thrown inside `render()` | animation freezes (1 of 6 samples changed) | animation continues, warning logged |
| Realistic state flips on a fast network | fine | fine (combined volume stays at or above 0.19) |

Known limits that were measured, not fixed:

- If a request is truly hung and you switch sound off and on, the retry waits on that
  same request until the 8 s stall limit, then falls back to the next track.
- The status label shows the track the state machine *wants* (`DANGER`), not the
  fallback that is actually playing (`warning`).
- A synthetic stress test (danger and witch alternating every 250 ms, which the app
  cannot produce because `witch` is fixed per session) dips the combined volume to
  about 0.03 for roughly 1.5 s. The previous build dipped the same way (0.04), so this
  is not new. With realistic flips the combined volume stayed at or above 0.19.
- Nothing was tested on a real iPhone, or with the real mp3 files decoding in the
  browser. The iOS case was simulated by making `volume` read-only, and the R2 host was
  simulated with short WAV clips. A direct HEAD request to the real bucket returned
  HTTP 200 for all five tracks.
