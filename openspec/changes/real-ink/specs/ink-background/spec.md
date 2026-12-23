## MODIFIED Requirements

### Requirement: The simulation's cost adapts to the device

The level of detail SHALL be chosen by timing the device rather than fixed, and
the device pixel ratio SHALL be capped per level. While the page is open the
drawing effort SHALL follow the load in both directions. Ink that is in the water
SHALL never vanish because the effort or the level changes.

#### Scenario: The page is opened on a phone

- **WHEN** the device draws slowly in the timing at the start
- **THEN** the simulation uses a coarser level
- **AND** the levels are documented values, not incidental ones

#### Scenario: The load rises for a while

- **WHEN** pictures arrive late over a sustained period
- **THEN** the ink is drawn less often or with fewer layers
- **AND** the ink in the water stays and keeps moving
- **AND** the effort rises again, step by step, once pictures arrive on time

#### Scenario: The lowest effort is still too much

- **WHEN** pictures arrive late at the lowest effort of a level
- **THEN** no new drop falls until the water is clear
- **AND** the simulation then continues at the next coarser level

#### Scenario: The frame budget is missed persistently

- **WHEN** the coarsest level at its lowest effort stays below 20 pictures a
  second for 90 pictures
- **THEN** the simulation stops and the still ground is shown
- **AND** the page's content and its legibility are never degraded to avoid it

## ADDED Requirements

### Requirement: The ink behaves like ink in water

A drop SHALL fall into the water from the top edge, sink, open and thin out into
veils. Its darkness SHALL follow from the amount of ink along the line of sight.
It SHALL NOT be blurred with age.

#### Scenario: A drop falls

- **WHEN** the simulation runs and a drop enters
- **THEN** it is a dense body in the core colour at first
- **AND** it spreads into folded veils that become paler as they become wider

#### Scenario: Several drops are watched

- **WHEN** several drops have fallen, nine to sixteen seconds apart
- **THEN** they differ in shape, in place and in how they open

#### Scenario: The device cannot draw into float textures

- **WHEN** the browser offers no WebGL 2 context or no float render targets
- **THEN** the still ground is shown and the motion switch is not offered
- **AND** nothing throws into the console
