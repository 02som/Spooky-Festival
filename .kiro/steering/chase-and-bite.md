# Boss chase / bite cinematic

Source of truth: `js/app.js` (`BITE_TIMING`, `BITE_THRESHOLD`, `phaseAt`, `updateFrame`, `render`).

## Trigger condition

```js
if ((!bite || eventTime - bite.start >= BITE_TIMING.transform) &&
    attacker?.value <= BITE_THRESHOLD && victim) { bite = {...} }
```

A bite cinematic starts only when **all** of these hold:

1. No bite is currently in flight, or the previous one has fully finished
   (`age >= BITE_TIMING.transform`, i.e. 4.2s).
2. The current boss's value is `<= BITE_THRESHOLD` (**-3%**). A boss sitting between
   0% and -3% chases visually (via panic/urgency, see below) but never bites.
3. There is an eligible `victim`: a stock with `canBeBitten === true` (see
   `market-and-zombie-states.md`) that is currently `cursed` or `zombie`.

Only **one** bite can be in flight at a time, and `victim = fighters.find(...)` takes
the first eligible match in ticker order. If multiple stocks newly fall in the same
frame, only one gets the cinematic — the others still change state, color and sprite
instantly with no lunge/bite/freeze/transform sequence.

## Timing constants (do not change without updating this doc)

```js
const FRAME_SECONDS = 5;
const BITE_TIMING = { chase: 1.4, bite: 1.7, freeze: 2.6, transform: 4.2 };
const BITE_THRESHOLD = -3;
```

`phaseAt(age)`, where `age = elapsed - bite.start`:

| Age range | Phase | What happens |
|---|---|---|
| `< 0` or `>= 4.2` | `run` | Normal formation movement/sprites |
| `< 1.4` | `lunge` | Boss interpolates toward the victim (`contactX`), victim still moving |
| `< 1.7` | `bite` | Contact frame; `BITTEN` hint + shake/glow on the victim sprite |
| `< 2.6` | `freeze` | Victim locked in place; `FALLING BEHIND` announcement |
| `< 4.2` | `transform` | Victim sprite crossfades from its pre-bite pose to zombie/cursed; `TURNING` announcement |

After 4.2s the bite is over and a new one can start on the next qualifying frame.

## Movement during the cinematic (`render`)

- Boss lunges toward `contactX = victimX + 54/w` with `approach = ease(age/1.4)`
  scaling the lunge in, then `retreat = ease((age-1.7)/.8)` scaling it back out after
  the bite frame — the boss visibly backs off once the bite lands.
- The victim's x/y interpolate toward the bite contact point by `conversion =
  ease((age - freeze)/(transform - freeze))`, i.e. it only visually "settles" into
  the bite position during the `transform` phase, not before.

## Panic / urgency (applies outside an active bite too)

- `threatRange = .36` (normalized track width). Each fighter computes `distance` to
  the nearest opposite-side threat (human → nearest zombie ahead of it on track,
  zombie → nearest human behind it) and derives `danger = clamp(1 - distance/threatRange, 0, 1)`.
- The boss and its immediate target pair get an additional `pairPanic` that visually
  compresses the gap between them (`bossGap = max(.055, 68/trackWidthPx)`) without
  changing their rank-based `targetX` — this is purely cosmetic pursuit, it never
  reorders the formation.
- `urgency` (max of danger/pairPanic/lunge-override) drives running sprite fps and
  sideways wobble amplitude. Don't read urgency as a state signal — it's animation
  juice layered on top of the state machine in `market-and-zombie-states.md`.

## Do not break

- `BITE_THRESHOLD = -3` is a deliberate narrative gate (the boss must be meaningfully
  down, not just the day's worst performer by a hair) — don't trigger bites purely
  off "is boss" without the threshold check.
- The 4.2s cooldown (`BITE_TIMING.transform`) is the only thing preventing bite
  cinematics from overlapping. If you add a second simultaneous victim queue, keep a
  per-victim cooldown or the lunge/freeze math (which assumes a single global `bite`
  object) will break.
- `FRAME_SECONDS = 5` only applies to Historical/Custom replay frame spacing. Live
  mode drives `elapsed` off wall-clock `requestAnimationFrame` deltas directly —
  don't assume `eventTime` is always `index * FRAME_SECONDS`.
