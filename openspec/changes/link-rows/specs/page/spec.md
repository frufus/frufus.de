## ADDED Requirements

### Requirement: The link rows answer when they are met

The three destinations SHALL start at one common edge. A row that is pointed at,
pressed or focused by keyboard SHALL show it calmly and within its own width.

#### Scenario: A visitor points at a row

- **WHEN** the pointer is on a link row, or the keyboard focus reaches it
- **THEN** a pale gradient of ink rises from the middle of its line
- **AND** its destination is set in full ink and its arrow moves slightly
- **AND** the line itself does not change

#### Scenario: The visitor prefers reduced motion

- **WHEN** the same happens under `prefers-reduced-motion: reduce`
- **THEN** the row changes without a transition

### Requirement: The browser's own surfaces belong to the page

The browser's bars SHALL take the colour of the water where the browser allows it,
and selected text SHALL be shown as water on ink.

#### Scenario: The appearance changes

- **WHEN** the appearance is switched
- **THEN** the bars change with it
