# Requirements: Preload cleanup and audio resilience

Pre-submission polish. The app works today. The goal is to remove one unused load and
make the Cloudflare R2 soundtrack degrade quietly instead of failing loudly or
piling up tracks. **No change to animation behavior.**

Related steering: `product.md`, `audio-bgm.md`, `witching-day.md`,
`market-and-zombie-states.md`, `chase-and-bite.md`, `helicopter-rescue.md`.

## Findings that motivate this spec

- `js/app.js` still preloads 38 ticker-name images from `assets/name/` (~64 KB). Nothing
  reads the result (`nameImages` is only written). The load runs in its own top-level
  `await`, after the character-image wave, so it delays the first frame.
- `js/audio.js` marks **all** sound as failed when any one track fails, has no stall
  timeout, and its "RETRY" likely re-uses a failed `<audio>` element without
  re-requesting. It cuts the old track as soon as a new one is chosen, even if the new
  one has not loaded yet. Rapid state changes can leave 3 tracks audible at once.
- `soundtrack.update()` is called inside `render()`. `tick()` only schedules the next
  frame after `render()` returns, so an exception in audio code would stop the whole
  animation loop.

## Requirement 1: Remove the unused ticker-name image preload

**User story:** As a visitor, I want the scene to appear without waiting for images it
never draws.

#### Acceptance criteria

1. WHEN the page loads in Historical, Custom or Live mode THEN the browser SHALL make
   zero requests to `assets/name/`.
2. WHEN the preload is removed THEN `nameGroups`, `nameTickers`, `nameImages` and the
   `await Promise.all(...)` that fills them SHALL all be removed, and no reference to
   them SHALL remain in `js/`.
3. WHEN the preload is removed THEN every other load (character frames, base sprites,
   witch/helicopter frames, vaccine, city/road backgrounds) SHALL be unchanged.
4. The files under `assets/name/` SHALL stay in the repository. Deleting them is a
   separate, reversible decision.

## Requirement 2: Audio survives a failed or slow connection

**User story:** As a visitor on a bad connection, I want the simulation to keep
running, and the music to keep going when it can, instead of all sound turning off.

#### Acceptance criteria

1. WHEN a track's `play()` is rejected for any reason other than our own interruption
   (`AbortError`), or does not start within 8 s, THEN the system SHALL mark only that
   track unavailable for 30 s.
2. WHEN the selected track is unavailable THEN the system SHALL play the nearest
   available track on the intensity scale `peaceful, calm, warning, danger, witch`
   (ties go to the calmer track). Track *selection* (witch > chase > infection ratio)
   SHALL NOT change.
3. WHEN every track is unavailable THEN the system SHALL show
   `AUDIO UNAVAILABLE · RETRY`, stop requesting audio, and leave the simulation running.
4. WHEN the user clicks the sound toggle after a failure THEN the system SHALL clear all
   unavailable marks and re-request tracks from the network, discarding any failed
   element state.
5. WHILE a newly selected track has not started playing THEN the previously audible
   track SHALL keep playing at its current volume, and the crossfade SHALL begin only
   when the new track has started. If the new track fails, the old one simply continues.
6. WHILE sound is enabled, the sim is playing, and no track has started yet THEN
   `#soundStatus` SHALL read `LOADING…`.
7. IF audio code throws THEN the error SHALL be caught inside `js/audio.js`, logged with
   `console.warn`, and SHALL NOT reach `render()` or `tick()`.

## Requirement 3: Fast state changes do not pile up crossfades

**User story:** As a viewer, I want the music to change cleanly even when the market
state flips quickly.

#### Acceptance criteria

1. WHEN the desired track changes again before a crossfade finishes THEN at most one
   outgoing track (the loudest) SHALL fade at the normal rate. Any other non-active
   track SHALL fade out at 4× speed.
2. WHEN a non-active track is still unpaused 3 s after the active track started
   playing THEN it SHALL be paused regardless of its volume (covers a stalled fade loop).
3. IF the browser ignores `HTMLMediaElement.volume` writes (iOS Safari) THEN outgoing
   tracks SHALL be paused as soon as the incoming track has started, instead of
   waiting for a volume of 0 that can never be reached.
4. Existing audio behavior SHALL be unchanged: the track mapping, the 1200 ms
   hysteresis (with `danger`/`witch` applying instantly), target volumes `.20` / `.07`
   (inspect), the ~1.5 s fade, the autoplay gating (`enabled`, `playing`, `unlocked`),
   and the immediate pause on sim pause or sound off.

## Requirement 4: No regressions to the animation rules

**User story:** As the developer, I want this change to be unable to alter the scene.

#### Acceptance criteria

1. Only these edits SHALL be made: removal of the name-preload block in `js/app.js`, and
   changes inside `js/audio.js`. No other code file SHALL change.
2. The exports of `js/audio.js` (`soundtrack.unlock`, `soundtrack.setPlaying`,
   `soundtrack.update`) and the `soundtrack.update({...})` call site in `render()` SHALL
   keep their current signatures.
3. The constants and functions defined in the steering files SHALL be untouched:
   `BITE_TIMING`, `BITE_THRESHOLD`, `FRAME_SECONDS`, `updateFrame`, `getBoss`,
   `formation`, `rescuePose`, `drawRescue`, `witchDays`.
4. WHEN the work is finished THEN `.kiro/steering/audio-bgm.md` SHALL describe the
   shipped behavior, including the correction that pause and sound-off cut audio
   immediately.

## Out of scope

- Rewriting audio with Web Audio API.
- Local audio fallback files (steering forbids audio binaries in git).
- Automated tests (the project has no JS test setup). Verification is manual.
- Deleting unused assets, and the other issues from the earlier review.
