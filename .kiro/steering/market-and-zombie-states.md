# Market rules → zombie states

Source of truth: `js/app.js` (`updateFrame`, `getBoss`, `formation`), `backend/market_logic.py` (`pct_change`).

## Quote → percent change

Backend computes `pct_change(price, previous_close) = round((price/previous_close - 1) * 100, 2)`.
All frontend thresholds below operate on this rounded percent value (`f.value`), not raw price.

## State classification (`updateFrame`, evaluated in this order — order matters)

```js
f.state =
  f.ticker === boss ? 'boss' :
  f.value < 0 ? (prior.cursed ? 'cursed' : 'zombie') :
  f.value === 0 ? 'neutral' :
  f.value >= 1 ? 'safe' :
  'human';
```

| State | Condition |
|---|---|
| `boss` | Worst performer this frame (see below). Overrides every other rule. |
| `cursed` | `value < 0` AND the stock carries a `cursed` flag (only settable on a witching day — see `witching-day.md`) |
| `zombie` | `value < 0`, not flagged cursed |
| `neutral` | `value === 0.00` exactly |
| `safe` | `value >= 1` (percent) |
| `human` | `0 < value < 1` |

`sequences.cursed` and `characterImages.cursed` are aliased to the `zombie` assets —
cursed stocks reuse zombie sprites, the difference is purely a label/color
(`--curse` vs `--zombie`) plus the sigil overlay in `drawSprite`. Don't expect a
dedicated "cursed" sprite set to exist.

## Boss selection (`getBoss`)

```js
function getBoss(quotes) {
  return Object.keys(quotes).reduce((boss,ticker) =>
    quotes[ticker] < (boss === null ? 0 : quotes[boss]) ? ticker : boss, null);
}
```

- The boss is the single most-negative performer in the current frame. A ticker can
  only become boss if its value is **strictly less than 0** (the initial comparison
  baseline is `0`, not `+Infinity`) — if every stock is at or above 0, there is no boss.
- Ties keep the earlier-found ticker (strict `<`, not `<=`), so iteration order
  (`Object.keys(quotes)`, i.e. sector list order in `backend/sectors.py`) decides the
  tiebreak. Don't rely on "the boss" being stable across a reorder of a sector's
  ticker list when two stocks are tied at the same worst value.
- There is exactly one boss per frame. The UI has no concept of co-bosses.

## Transition flags carried in `history` (per ticker, across frames)

- `hasFallen` — sticky true once `value < 0` at least once.
- `canBeBitten` — true only on the frame a stock **newly** crosses from `>=0` to `<0`
  (`fell`) **and** its previous value was `< 1` (i.e. it fell from the human zone, not
  from `safe`). A `safe` stock (≥1%) that crashes straight into negative territory is
  never a bite target — it becomes a zombie/cursed stock with no bite cinematic.
- `vaccinated` — set true the frame a previously-fallen stock turns positive again
  (triggers the rescue cinematic, see `helicopter-rescue.md`); reset to false as soon
  as the stock goes negative again, so a stock can be rescued more than once across a
  session, once per fall episode.
- `cursed` — only ever set on a witching day, only on the frame a stock newly falls;
  cleared the moment that stock is rescued.
- `curseAt` — timestamp of the most recent "newly fell" event, regardless of witching
  day. Drives the `NEW INFECTION` / `THE WITCHES CAST A CURSE` banner (`render`,
  1.45s display window), independent of the per-stock `cursed` flag.

## Track formation / ranking (`formation`)

```js
const survivors = fighters.filter(f => f.value >= 0).sort((a,b) => b.value - a.value || a.index - b.index);
const infected  = fighters.filter(f => f.value < 0).sort((a,b) => a.value - b.value || a.index - b.index);
const ordered = [...survivors, ...infected];
```

- Track position (left → right) directly encodes rank: best performer is frontmost,
  worst performer (the boss) is always at the very back of the pack.
- Ties within survivors/infected break on `index` (original ticker order), matching
  the boss tiebreak behavior above.
- `targetY` alternates between two lanes (`.85`/`.95`) by **position index parity**,
  not by state — this is a visual staggering device, not a grouping signal.

## Do not break

- Keep the classification order (`boss` → negative → `=== 0` → `>= 1` → else) —
  reordering changes which state wins when a value is exactly `0` or exactly `1`.
- Keep `canBeBitten`'s `prior.last < 1` guard — removing it lets `safe` stocks trigger
  bite cinematics, which currently never happens by design.
- If a sector's ticker list order changes, boss/formation tiebreaks will shift for
  stocks tied at the same value. That's expected, not a bug, but don't "fix" it by
  adding a secondary sort key without updating this doc.
