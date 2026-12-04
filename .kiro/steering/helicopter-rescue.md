# Helicopter rescue cinematic

Source of truth: `js/app.js` (`rescuePose`, `drawRescue`, the `recoveredAt`/`vaccinated` handling in `updateFrame`).

## Trigger

In `updateFrame`, a stock is rescued the first frame it turns positive again after
having been negative at least once this session and not already mid-rescue:

```js
if (index > 0 && f.value > 0 && prior.hasFallen && !prior.vaccinated) {
  prior.vaccinated = true;
  f.recoveredAt = eventTime;
  f.rescueX = f.x; f.rescueY = f.y;
  f.rescueFrom = ['boss','cursed','zombie'].includes(f.state) ? f.state : 'zombie';
  prior.cursed = false;
}
```

- `f.state` read here is still **last frame's** state (state reassignment happens
  later in the same function) — `rescueFrom` is genuinely "what it looked like right
  before recovering", defaulting to `'zombie'` only as a safety fallback.
- `prior.cursed` is cleared on rescue — a cursed stock that recovers comes back as a
  normal survivor, it does not stay flagged cursed if it falls again later in the same
  session (it would need to newly fall again on a witching day to re-earn `cursed`).
- `vaccinated` resets to `false` as soon as the stock goes negative again, so the same
  ticker can be rescued multiple times in one session — once per fall episode.

## Timeline (`rescuePose`, `a = elapsed - recoveredAt`, total duration 4.5s)

This is wall-clock (`elapsed`), not frame-indexed — it plays out in real seconds of
playback regardless of replay/live mode, and is expected to resolve within the ~5s a
single replay frame stays on screen.

| Age (`a`) | Phase | Visual (`drawRescue` / hint text) |
|---|---|---|
| `< 0` | — | not yet triggered (`rescuePose` returns `null`) |
| `0 – .8` | inject | Vaccine icon (`effectImages.vaccine`) travels from the helicopter position to the stock. Hint: `✚ VACCINE` |
| `.8 – 1.2` | — | vaccine arrives (interpolated hand-off position `hx/hy`) |
| `1.2 – 2.0` | heal | Expanding ring + 8 orbiting tick particles at the rescue point; `heal = ease((a-1.2)/.8)` crossfades the sprite from `rescueFrom` to the current state. Hint: `RECOVERING` |
| `2.0 – 3.8` | airlift | Cable line from the helicopter down to the carried stock; stock is carried toward its new formation slot (`endX`/`endY`). Hint: `AIRLIFT` |
| `3.8 – 4.5` | drop | Stock eases from the carry position into its final `targetX`/`targetY`. Hint: `RESCUED!` |
| `>= 4.5` | — | `rescuePose` returns `null`; stock is a normal survivor again |

- `endX` is computed relative to other fighters recovering at the **same**
  `recoveredAt` timestamp (`.08 + count * .12`), so simultaneous rescues land in a row
  rather than stacking on top of each other.
- While `a < 3.8`, the ticker's button position is pinned to the rescue path
  (`x = rescue.x; y = rescue.y`), overriding normal formation easing — don't expect
  `f.targetX`/`f.targetY` to apply during inject/heal/airlift.
- `drawSprite` crossfades `rescueFrom` → current state using `heal`, same mechanism
  the bite transform uses for human → zombie, just reversed.

## Do not break

- The four age thresholds (`.8`, `1.2`/`2.0` heal window, `3.8` carry end, `4.5` total)
  are tuned to the helicopter/vaccine sprite frame counts — changing the total
  duration without re-checking `effectImages['헬리콥터']` and `effectImages.vaccine`
  frame timing will visibly desync the animation.
- Keep `vaccinated` as the single re-entrancy guard. If you add any other code path
  that sets `recoveredAt`, make sure it also respects `vaccinated`, or a stock already
  mid-rescue can get re-triggered and jump position.
- `rescueFrom` must stay one of the actual sprite states (`boss`/`cursed`/`zombie`) —
  `drawCharacter` has no fallback for an arbitrary string here.
