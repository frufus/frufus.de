## ADDED Requirements

### Requirement: The ink makes way for a link that is being aimed at

While a link row is pointed at or focused by keyboard, the simulation on WebGPU SHALL
part the ink behind it by a flow of clear water.

#### Scenario: Ink lies behind the row

- **WHEN** a visitor points at a link with ink behind it
- **THEN** the ink moves away from the row and thins out there within about a second
- **AND** nothing is laid over the ink

#### Scenario: The visitor moves on

- **WHEN** the row is no longer pointed at
- **THEN** the ink goes on moving from where it is

#### Scenario: The ink runs on WebGL 2

- **WHEN** the browser has no WebGPU
- **THEN** the ink stays where it is and the row answers as described for the page
