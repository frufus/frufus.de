## ADDED Requirements

### Requirement: The site carries a mark of its own

The site SHALL ship a favicon it chose, drawn from the same tokens as the rest
of the interface, and SHALL NOT ship the one its build tool supplied.

#### Scenario: A visitor opens the site in a tab

- **WHEN** the browser requests the site's icon
- **THEN** it receives a mark showing the drop crossing the waterline
- **AND** the mark is legible at 16 pixels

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
