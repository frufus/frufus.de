## ADDED Requirements

### Requirement: The ink uses the best technique the browser offers

The simulation SHALL run on WebGPU where the browser offers a real graphics card
through it, and on WebGL 2 otherwise.

#### Scenario: The browser has WebGPU

- **WHEN** the page is opened in a browser with WebGPU
- **THEN** the ink runs on WebGPU

#### Scenario: WebGPU fails or cannot keep up

- **WHEN** WebGPU raises an error, loses its device or misses the frame budget
- **THEN** the ink starts again from clear water on WebGL 2
- **AND** the still ground is shown in between, and for good if that fails too

#### Scenario: The browser has no WebGPU

- **WHEN** the page is opened in a browser without WebGPU
- **THEN** the ink runs on WebGL 2 and nothing throws into the console
