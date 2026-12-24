## MODIFIED Requirements

### Requirement: The blend stops where the background stops

Where the background is the still ground rather than the simulation's own picture, the
content layer SHALL NOT blend. It renders in the ordinary `--fds-*` ink tokens
on the water, and the contrast floors SHALL hold there as measured values. Ink the
reader has stopped with the switch is the simulation's own picture: the content goes
on blending with it.

#### Scenario: WebGL is unavailable

- **WHEN** the page renders with no WebGL context
- **THEN** the content layer does not blend
- **AND** every readable text reaches at least 4.5:1, and every affordance at
  least 3:1, against the still ground in both appearances

#### Scenario: The visitor prefers reduced motion

- **WHEN** the page renders under `prefers-reduced-motion: reduce`
- **THEN** the content layer does not blend
- **AND** the same floors hold as in the scenario above

#### Scenario: The simulation stops during a session

- **WHEN** the context is lost, or the preference changes to `reduce`, while the
  page is open
- **THEN** the content layer stops blending in the same frame the background
  stops moving
- **AND** no intermediate state renders in which a still background is behind
  blended text

#### Scenario: The floors are checked

- **WHEN** the measurement runs against the still ground
- **THEN** it reports the contrast of every text and affordance colour used in
  the unblended state, in both appearances
- **AND** the test suite fails if any of them falls below its floor
