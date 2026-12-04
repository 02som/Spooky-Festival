# Witching day

Source of truth: `js/app.js` (`witchDays`, `witchDay`, the `drawStreet`/`drawSprite` overlays, `soundtrack.update`).

## What it is

A hardcoded set of 2026 quarterly (quadruple) witching Fridays:

```js
const witchDays = new Set(['2026-03-20','2026-06-18','2026-09-18','2026-12-18']);
```

`witchDay = witchDays.has(date)` where `date` is the active session date (Historical
pick, Custom replay date, or the resolved session date in Live mode).

**This set is hand-maintained and only covers 2026.** It is not derived from a
calendar rule. If the project continues into 2027, this Set needs new dates added
manually — don't replace it with a computed "third Friday of March/June/Sep/Dec"
rule without checking against this doc, since the narrative is specifically tied to
these dates, not a general witching-day algorithm.

In Live mode, `witchDay` and the `#dayLabel` text/class are recomputed **after** the
session resolves (`dataset.meta.date`), because the effective live session may not be
"today" (e.g. weekend/holiday falls back to the last completed session).

## What it changes

1. **Day label** — `#dayLabel` reads `QUADRUPLE WITCHING DAY` (class `cursed`) instead
   of `NORMAL TRADING DAY`.
2. **Cursed flag eligibility** — the `cursed` per-stock flag (see
   `market-and-zombie-states.md`) can only ever be set when `witchDay` is true, and
   only on the frame a stock newly falls. On a normal trading day, falling stocks are
   always plain `zombie`, never `cursed`.
3. **Street overlay (`drawStreet`)** — a faint purple tint
   (`rgba(157,123,255,.07)`) over the sky/horizon area, plus 4 looping witch sprites
   (`effectImages['마녀']`) flying across the background at 85px/s, evenly spaced.
4. **Per-sprite sigil (`drawSprite`)** — when a stock is currently `cursed`, negative,
   not mid-rescue, and past 50% of its infection crossfade
   (`infection > .5`), 7 small purple squares orbit its sprite.
5. **Announcement banner priority** — the `curse`/`infection` banner text is
   `THE WITCHES CAST A CURSE` on a witching day vs `NEW INFECTION` otherwise, driven
   by `curseAt` (any newly-falling stock), independent of whether that particular
   stock ends up `cursed` or plain `zombie`.
6. **Soundtrack** — `witchDay: true` forces the `witch` BGM track regardless of chase
   state, infection ratio, or anything else. It is the single highest-priority signal
   in `soundtrack.update` (see `audio-bgm.md`).

## Do not break

- `cursed` sprites are visually identical to `zombie` sprites
  (`sequences.cursed = sequences.zombie`) — don't expect separate character art to
  exist for the cursed state. The distinction is color (`--curse`), the sigil
  overlay, and the banner text only.
- The witch-day override on audio is unconditional — if you add new BGM states, keep
  `witch` checked first in `soundtrack.update`, before `chasing`/`infected` logic.
- Don't key any of this off "today's actual date" — `witchDay` always reflects the
  **session/replay date being viewed**, not the real-world current date.
