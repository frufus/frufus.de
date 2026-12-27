## REMOVED Requirements

### Requirement: The site carries a mark of its own

**Reason**: It demands an `f` crossing the waterline, its weight and the place of its
crossbar. The mark is no longer a letter.

**Migration**: "The site ships its own mark" below keeps what still holds.

## ADDED Requirements

### Requirement: The site ships its own mark

The site SHALL ship a favicon it chose, drawn from the same tokens as the rest
of the interface, and SHALL NOT ship the one its build tool supplied.

The mark SHALL show a drop of ink with two eyes, drawn in 16 by 16 pixels, on a ground of
its own. The shipped file SHALL be the picture the moving mark returns to, so that nothing
jumps when the script takes over or lets go.

#### Scenario: A visitor opens the site in a tab

- **WHEN** the browser requests the site's icon
- **THEN** it receives a mark showing a drop with two eyes
- **AND** the mark is legible at 16 pixels, on light and on dark tab strips

#### Scenario: The shipped mark and the moving one disagree

- **WHEN** a pixel of the shipped file differs from the still picture of the script
- **THEN** the test suite fails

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

### Requirement: The mark lives while the ink may move

While the page's ink may move and the switch that pauses it is offered, the mark SHALL
move: a drop falls in, opens its eyes, looks around and dissolves, and the next one falls.
It SHALL NOT be empty at any moment. In every other case the shipped mark SHALL be shown.

#### Scenario: The visitor goes to another tab

- **WHEN** the page is hidden for longer than five seconds
- **THEN** the drop has dissolved into drifting veils
- **AND** a new drop falls through them when the visitor returns

#### Scenario: The visitor is back at once

- **WHEN** the page is hidden for less than five seconds
- **THEN** the same drop pulls itself together again

#### Scenario: The visitor pauses the ink

- **WHEN** the motion switch is pressed while the ink moves
- **THEN** the shipped mark is back in the tab and stays still

#### Scenario: The visitor prefers reduced motion

- **WHEN** the page is opened under `prefers-reduced-motion: reduce`
- **THEN** the shipped mark is shown and never replaced

#### Scenario: The ink cannot run

- **WHEN** the browser has no WebGL, or the simulation gives up during the visit
- **THEN** the shipped mark is shown, because the page offers no switch to stop it

#### Scenario: The script does not arrive

- **WHEN** the mark's script fails to load
- **THEN** the page is unaffected and the shipped mark stays
