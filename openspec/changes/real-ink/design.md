# Design

The look was judged on the running page, on two devices: a desktop with a Radeon
R9 200 and a phone with a PowerVR DXT-48. Nothing here was accepted from a still.

## 1. A simulation, not an effect

**Chosen.** The water is a grid of cells in three dimensions: MacCormack
advection, viscosity, the weight of the ink, and 24 Jacobi iterations for the
pressure. The slices of the grid lie side by side in one texture. The ink is a
closed body whose nested layers are carried by the flow as points; each piece of
a layer keeps its amount of ink, so what is stretched becomes pale. Darkness is
the ink along the line of sight (Beer–Lambert).

**Rejected: improving the two-dimensional dye.** Veils are layers seen at an
angle. Without a third dimension there is nothing to see at an angle.

**Rejected: many particles.** Drawn as points they look like a cloud of points;
blurred until they do not, they look blurred.

**Rejected: blurring with age.** Ink that dissolves gets thinner, not softer.
Nothing about a drop's shape depends on its age. Its last traces are rinsed out
between 6.8 and 11.4 seconds of simulated time, because its place is needed.

## 2. Where the time goes, and what is done about it

Water, specks and layers cost about 10 ms on the phone. Drawing one old drop in
full cost 163 ms there and 173 ms on the desktop, all of it adding up layers over
many pixels. So:

- **A settled drop renews a third of its layers at a time.** The other two thirds
  are carried along with the water in between (temporal reprojection).
- **Each drop has its own map of motion.** With one shared map, pale drops slid
  along with a dense one in front of them.
- **A fading drop renews two thirds at a time, with fewer layers.** Missing layers
  do not show in pale ink; standing still between redraws does.
- **A young drop gets up to three times as many layers.** It covers few pixels,
  and its thin parts would betray every single one.

**Rejected after building it:** sums in 16 bits (loses up to 31% of the ink),
renewing a sixth at a time (smears folds), density per corner instead of per
triangle (far too dark), blending old and new pictures over time (no steadier,
further from the truth), water at half the rate (1 Hz gained).

## 3. Level and pace

The level — how fine water and ink are — is chosen once, by timing water and ink
on the smallest tank. The pace — how often and with how many layers the ink is
drawn — moves with the load. It goes down after a run of late pictures and comes
back up one rung after a calm while; if that rung fails, the next try waits twice
as long. Only when the last rung is not enough does the level change, and only
once the water is clear, because a new tank is an empty one.

**Rejected: guessing from the screen size**, as before. It says nothing about the
graphics card.

**The end of the ladder is unchanged:** below 20 pictures a second at the coarsest
level, for 90 pictures, the page goes to the still ground.

## 4. Measured

Pictures per second with one, two, three and four drops in the water:

| Device | Level | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- | --- |
| Radeon R9 200, 2406 × 1082 | 5 of 5 | 55 | 48 | 52 | 55 |
| PowerVR DXT-48, 617 × 1166 at 2.625 | 3 of 5 | 60 | 42 | 28 | – |

The last rungs aim for 30 pictures a second on purpose: even is better than fast.

## Risks

- **Third-party behaviour: float render targets.** The water needs
  `EXT_color_buffer_float`. Adding up in 32 bits needs `EXT_float_blend`; without
  it the sums fall back to 16 bits and dark ink turns paler.
- **Faint sliding of nearly dissolved veils** is reduced, not gone: parts that are
  not redrawn follow one motion per place and drop, while the layers behind it
  move at different speeds.
- **Headless checks use a software renderer** at a few pictures per second. They
  prove that ink is drawn, in which colours and without errors, not how fast.
