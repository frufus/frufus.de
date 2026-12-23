## MODIFIED Requirements

### Requirement: The page names its author and offers three ways onward

The page SHALL show a name, one sentence, and exactly three outbound links —
GitHub, mail and LinkedIn — each an activation target of at least 44 by 44
pixels. Each link row SHALL name its destination as readable text derived from
the link itself, so that the mail address can be read and copied without a
mail program. The mail link SHALL open in place rather than in a new tab, and
only the links that leave the site SHALL carry the outbound arrow.

#### Scenario: A visitor reaches for a link on a phone

- **WHEN** a link row is tapped anywhere within its row
- **THEN** the link activates
- **AND** the row's activation area is at least 44 pixels tall

#### Scenario: A link's destination is not yet known

- **WHEN** the project builds while any outbound destination is still a
  placeholder
- **THEN** the placeholder check fails and names the destination that is missing

#### Scenario: A visitor without a mail program wants to write

- **WHEN** the page is shown
- **THEN** the mail row shows the address as text
- **AND** activating the mail link does not open a new tab
- **AND** the mail row shows no outbound arrow

#### Scenario: The rows are shown on a phone

- **WHEN** the page is shown at 390 pixels wide in either language
- **THEN** every row keeps its label, its destination and, where it has one,
  its arrow on one line without overlap

### Requirement: The ink passes through the text

While the background is in motion, the content layer SHALL composite against it
with difference blending from a single source value, so that a glyph renders as
the inverse of whatever is behind it and the ink is visible inside the
letterforms. The sources SHALL be tinted so that blended text over water renders
neutral — neither warm nor cool — in both appearances.

#### Scenario: A plume crosses a line of text

- **WHEN** dense ink drifts across a glyph
- **THEN** that part of the glyph renders light against the dark ink
- **AND** the parts of the same glyph over water stay dark
- **AND** no ground, plate or scrim is drawn between the text and the background

#### Scenario: The appearance changes

- **WHEN** the appearance switches between light and dark
- **THEN** the content layer's own colour values do not change
- **AND** the text remains legible against the new water and the new ink,
  because the inversion performs the switch

#### Scenario: The blend is broken by an intervening layer

- **WHEN** any element between the background and the content layer creates a
  stacking context that isolates them
- **THEN** the test suite fails and names that element, because the blend would
  silently render against the wrong backdrop

#### Scenario: Blended text sits on water

- **WHEN** each blend source is composited by difference against `--fds-canvas`
  of either appearance
- **THEN** the result's red and blue channels differ by at most 0.012 in sRGB
- **AND** the test suite fails otherwise, because a grey source turns the
  water's blue into a warm fringe on dark water

## ADDED Requirements

### Requirement: The focus ring keeps its colour while the text blends

While the content layer blends, the focus indicator SHALL be drawn outside the
blended layer, in `--fds-focus` at the design system's focus width and offset,
around the focused control. In the still state the control's own outline SHALL
remain the indicator.

#### Scenario: A keyboard user tabs to a link while the ink is moving

- **WHEN** a link receives keyboard focus while the content layer blends
- **THEN** a ring in the computed value of `--fds-focus` surrounds that link
- **AND** the link's own outline does not render through the blend

#### Scenario: The background stops while a control has focus

- **WHEN** the content layer stops blending
- **THEN** the drawn ring is removed
- **AND** the control's own outline indicates focus

#### Scenario: Focus leaves the page's controls

- **WHEN** focus moves to no control, or a control is focused by pointer
- **THEN** no ring is drawn
