# page Specification

## Purpose
Defines what the page shows, in what order a visitor meets it, and how its text
and its background share one surface: the ink composites through the letterforms
while it is moving, and the ordinary contrast floors take over the moment it
stops.

## Requirements

### Requirement: The page is one screen

The site SHALL consist of a single screen with no navigation and no second
route. Everything a visitor can reach either sits on that screen or is an
external destination.

#### Scenario: A visitor arrives at the site

- **WHEN** the page is opened at any viewport size
- **THEN** the name, the sentence and the three links are all present without
  scrolling on a viewport of at least 390 by 640 pixels
- **AND** no in-page navigation control is offered

#### Scenario: A visitor requests a path that does not exist

- **WHEN** any path other than the root is requested
- **THEN** the site does not depend on a rewrite rule to answer it, because it
  declares no client-side routes at all

### Requirement: The ink passes through the text

While the background is in motion, the content layer SHALL composite against it
with difference blending from a single source value, so that a glyph renders as
the inverse of whatever is behind it and the ink is visible inside the
letterforms.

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

### Requirement: The blend stops where the background stops

Where the background is a still image rather than a running simulation, the
content layer SHALL NOT blend. It renders in the ordinary `--fds-*` ink tokens
on the water, and the contrast floors SHALL hold there as measured values.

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

### Requirement: The page names its author and offers three ways onward

The page SHALL show a name, one sentence, and exactly three outbound links —
GitHub, mail and LinkedIn — each an activation target of at least 44 by 44
pixels.

#### Scenario: A visitor reaches for a link on a phone

- **WHEN** a link row is tapped anywhere within its row
- **THEN** the link activates
- **AND** the row's activation area is at least 44 pixels tall

#### Scenario: A link's destination is not yet known

- **WHEN** the project builds while any outbound destination is still a
  placeholder
- **THEN** the placeholder check fails and names the destination that is missing

### Requirement: The site carries a mark of its own

The site SHALL ship a favicon it chose, drawn from the same tokens as the rest
of the interface, and SHALL NOT ship the one its build tool supplied.

The mark SHALL show the site's initial crossing the waterline and inverting as
it does, and SHALL carry a stroke weight heavier than any the page's own
typography uses — because the weight, not the shape, is what decides whether a
letterform survives at 16 pixels.

#### Scenario: A visitor opens the site in a tab

- **WHEN** the browser requests the site's icon
- **THEN** it receives a mark showing an `f` crossing the waterline
- **AND** the part of the letter above the line is drawn in ink on water, the
  part below it in water on ink
- **AND** the mark is legible at 16 pixels

#### Scenario: The letter is drawn at the page's own type weight

- **WHEN** the mark's stroke weight is reduced toward the weight the page uses
  for its display step
- **THEN** the test suite fails, because the letter would close up at 16 pixels

#### Scenario: The whole crossbar is above the waterline

- **WHEN** the waterline is placed on or above the crossbar
- **THEN** the test suite fails, because the letter then reads as a hook rather
  than as an `f`

#### Scenario: The mark's colours are compared with the design system

- **WHEN** the test suite reads the mark and the design system's shipped tokens
- **THEN** every colour in the mark matches the value of `--fds-canvas` or
  `--fds-ink` for the appearance it is declared in
- **AND** the suite fails, naming the colour, when they disagree

#### Scenario: The build tool's own icon is still present

- **WHEN** the shipped mark is the one the scaffold supplied
- **THEN** the test suite fails

#### Scenario: The mark is fetched with no stylesheet

- **WHEN** the icon is loaded as its own document
- **THEN** it renders completely, because it references no font, no stylesheet
  and no custom property
