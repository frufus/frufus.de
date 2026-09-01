## Purpose

Defines what the page shows, in what order a visitor meets it, how the imprint
is reached, and the one guarantee that everything else on the page is arranged
around: no readable text ever sits on a ground whose contrast has not been
measured against the worst case the background can produce.

## ADDED Requirements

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

### Requirement: The imprint is reachable without leaving the page

The imprint SHALL open in a modal dialog built on the platform `dialog` element,
and SHALL be reachable and dismissable by keyboard alone.

#### Scenario: A visitor opens the imprint

- **WHEN** the imprint control is activated
- **THEN** a modal dialog opens, focus moves into it, and the rest of the page
  is inert

#### Scenario: A visitor dismisses the imprint

- **WHEN** Escape is pressed while the dialog is open
- **THEN** the dialog closes and focus returns to the control that opened it

#### Scenario: The imprint's required details are not yet known

- **WHEN** the project builds while the imprint still contains placeholder text
- **THEN** the placeholder check fails and names it
