## ADDED Requirements

### Requirement: Now and then a drop comes as twins

On WebGPU a drop SHALL occasionally fall as two mirror images side by side.

#### Scenario: Twins fall

- **WHEN** twins enter the water
- **THEN** they are mirror images of each other at first
- **AND** they grow different as the water moves them

#### Scenario: The water is already busy

- **WHEN** a drop is due while fewer than three places are free
- **THEN** a single drop falls
- **AND** when no place is free it waits; ink that can still be seen never vanishes for it
