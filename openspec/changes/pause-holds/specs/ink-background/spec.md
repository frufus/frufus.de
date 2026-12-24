## ADDED Requirements

### Requirement: The reader's pause holds the ink

Pausing with the switch while ink is in the water SHALL keep that ink on the screen
exactly where it is. Starting again SHALL go on from there.

#### Scenario: The reader pauses

- **WHEN** the switch is pressed while the ink runs
- **THEN** the ink stands still
- **AND** after a few pictures no further animation frame is requested

#### Scenario: Something changes while it is held

- **WHEN** the appearance or the size of the window changes
- **THEN** the same ink is drawn again in the new colours or size

#### Scenario: The reader starts it again

- **WHEN** the switch is pressed again
- **THEN** the same ink flows on

#### Scenario: There is nothing to hold

- **WHEN** the switch is pressed while the water is clear, or before the first picture
- **THEN** the still ground is shown

#### Scenario: Nobody chose the moment

- **WHEN** the system asks for reduced motion during a visit, or a pause is remembered
  from an earlier one
- **THEN** the still ground is shown, not held ink
