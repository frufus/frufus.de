## MODIFIED Requirements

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
