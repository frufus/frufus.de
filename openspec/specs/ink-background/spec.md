# ink-background Specification

## Purpose
Defines the ink-in-water background: where its colours come from, what it does
when the appearance changes, and — the part that matters most — what remains
when the visitor's browser, preferences or hardware cannot support it.

## Requirements

### Requirement: The simulation's colours come from tokens

The simulation SHALL receive its water, veil and core colours as uniforms whose
values are read from the document's computed `--fds-canvas`, `--fds-ink-subtle`
and `--fds-ink`. No colour literal exists in a shader or in the code that feeds
one.

#### Scenario: The page boots

- **WHEN** the simulation initialises
- **THEN** it reads the three computed custom properties from the document
- **AND** renders with those values

#### Scenario: A colour literal is introduced into the simulation

- **WHEN** a hex, `rgb()` or `oklch()` literal, or a numeric colour triple,
  appears in the simulation or postprocessing sources
- **THEN** the enforcement check fails and names the file and the literal

#### Scenario: The token values are read more often than they change

- **WHEN** the simulation renders a frame
- **THEN** it does not read a computed style
- **AND** the uniforms hold the values written at boot or at the last appearance
  change

### Requirement: The background repaints with the appearance

When the document's appearance changes, the background SHALL change with it,
without a reload and without recreating the simulation.

#### Scenario: A visitor switches to dark while the page is running

- **WHEN** the appearance changes from light to dark
- **THEN** the water becomes the dark canvas colour and the ink core becomes the
  light ink colour
- **AND** the ink already in the water is re-rendered in the new colours rather
  than cleared

### Requirement: The page is complete without WebGL

Where a WebGL context cannot be obtained, the page SHALL render its content in
full and present a still ground drawn from the same tokens.

#### Scenario: WebGL is unavailable

- **WHEN** a WebGL context cannot be created
- **THEN** no canvas element is added to the document
- **AND** the still ground is shown in its place
- **AND** every text, link and control behaves exactly as it does with the
  simulation running

#### Scenario: The context is lost after the page has loaded

- **WHEN** the WebGL context is lost while the page is open
- **THEN** the page falls back to the still ground
- **AND** nothing throws into the console

### Requirement: Reduced motion stops the simulation, it does not slow it

Under `prefers-reduced-motion: reduce`, the simulation SHALL render no animation
frames at all, and the still ground SHALL be shown instead.

#### Scenario: A visitor prefers reduced motion

- **WHEN** the page is opened with `prefers-reduced-motion: reduce`
- **THEN** no animation frame is requested
- **AND** the still ground is shown
- **AND** the page's appearance is otherwise identical

#### Scenario: The preference changes while the page is open

- **WHEN** the preference changes to `reduce` during a session
- **THEN** the simulation stops within one frame and the still ground replaces it

### Requirement: The simulation's cost adapts to the device

The grid resolutions SHALL be chosen from the device's capabilities rather than
fixed at the values the `ink` sketch uses, and the device pixel ratio SHALL be
capped.

#### Scenario: The page is opened on a phone

- **WHEN** the viewport is narrow or the device reports limited capability
- **THEN** the simulation uses reduced dye and physics grid resolutions
- **AND** the reduction is a documented value, not an incidental one

#### Scenario: The frame budget is missed persistently

- **WHEN** rendering cannot keep up over a sustained period
- **THEN** the simulation steps down to a lower resolution or stops and shows the
  still ground
- **AND** it never degrades the page's content or its legibility to do so

### Requirement: The background is inert to assistive technology

The background SHALL contribute nothing to the accessibility tree and SHALL
never receive focus.

#### Scenario: A screen reader traverses the page

- **WHEN** the page is read in document order
- **THEN** the background contributes no node
- **AND** the reading order is the name, the sentence, the links and the two
  switches
