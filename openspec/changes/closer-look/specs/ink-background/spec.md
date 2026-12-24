## ADDED Requirements

### Requirement: Held ink can be looked at closely

While the ink is held by the reader's pause, on WebGPU, the page SHALL let them magnify
it up to eight times and move the view. The magnified ink SHALL be drawn anew, not only
enlarged.

#### Scenario: The reader looks closer

- **WHEN** the ink is held and the wheel is turned or two fingers are spread
- **THEN** the ink grows around that point at once
- **AND** it is sharp shortly after the gesture ends
- **AND** the text fades away and only the switches remain

#### Scenario: The reader goes back

- **WHEN** they zoom out, double click, or press `Esc` or `0`
- **THEN** the whole ink and the text are shown again

#### Scenario: The ink flows on

- **WHEN** the switch is pressed during a closer look
- **THEN** the whole is shown and the ink moves on from where it was held

#### Scenario: The browser's zoom is used

- **WHEN** the wheel is turned with `Ctrl` held
- **THEN** the page is zoomed by the browser as usual

#### Scenario: The page does not fit the window

- **WHEN** the page has to scroll and the ink is seen as a whole
- **THEN** wheel and finger scroll it
