# Design

**A picture per moment, not a second simulation.** The mark is a pure function of a small
clock. At 256 pixels nobody can tell it from a simulation, and a function can be tested
without a browser. Running the page's tank for the tab was rejected: it needs a graphics
context and would compete with the one the visitor is looking at.

**The still mark is one frame of the moving one.** `public/favicon.svg` is transcribed
from `stillMark()`, and a test compares them pixel by pixel. Two separate drawings would
drift apart, and the mark would jump whenever the script takes over or lets go.

**It moves only while the page offers the switch that stops it.** Without WebGL, or after
the simulation has given up, there is no switch, and the shipped mark stays. The same
holds for reduced motion and for a pause. Letting the mark move there was rejected:
nobody could stop it.

**A pause returns to the still mark** rather than holding the current frame. The page
holds the ink so that it can be looked at closely; a tab offers nothing to look at, and a
held cloud would no longer be recognisable as the mark.

**Colours come from the computed tokens and follow the page's appearance**, like the
browser's own bars. The shipped SVG can only follow the system. The two differ when a
visitor has chosen the other appearance; the tile has its own ground, so both are legible
on any tab strip.

**The tab is only touched when the picture changes.** It is redrawn eight times a second
at most, and while the drop looks straight ahead nothing is written at all.

## Risks that depend on others

- **Hidden tabs are slowed by the browser**, to about one tick a second and later less.
  The clock counts elapsed time, not ticks, so the drop still dissolves in time, in fewer
  steps.
- **Not every browser repaints a changed icon.** Safari is the likely one. It keeps
  showing the shipped mark, which is complete by itself.
