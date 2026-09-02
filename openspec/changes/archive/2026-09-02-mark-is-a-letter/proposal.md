## Why

The mark is now an `f`. The requirement archived a day earlier says it shows a
drop, and a spec that describes something the code no longer does is worse than
no spec: it is a spec people learn to stop reading.

The shape changed because the site's owner asked for a letter after seeing both,
which overrules the design note that rejected one. That note's reasoning is
worth keeping rather than deleting — it was right about *why* a letterform is
risky at 16 pixels, and wrong that the risk could not be paid off. What paid it
off was weight, and weight is therefore what this requirement now pins.

## What Changes

- **Changed:** the `page` capability's mark requirement — an `f` rather than a
  drop, with the letter's weight and the crossbar's position stated, because
  both are load-bearing and neither is obvious from looking at the result.

**User-visible outcome:** none. The mark shipped in the previous commit; this
makes the specification true again.

### Non-Goals

- **No change to the mark itself.** This change exists to catch the
  specification up, not to revise the drawing a second time.
- **No general rule about letterforms in marks.** One favicon is not a policy.

## Capabilities

### Modified Capabilities

- `page`: the mark requirement now describes the letter, and names the two
  properties that make it legible at the size it is actually used.

## Impact

- **New files:** none.
- **Dependencies:** none.
- **Risk — none new.** The behaviour already ships and is already tested; what
  changes is the sentence describing it.
