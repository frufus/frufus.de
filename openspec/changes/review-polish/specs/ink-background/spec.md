## MODIFIED Requirements

### Requirement: The page is complete without WebGL

Where a WebGL context cannot be obtained, the page SHALL render its content in
full and present a still ground drawn from the same tokens. The still ground
SHALL be a picture of ink — never blank water — placed clear of the unblended
text: beside the reading column on wide screens, below the links on a phone. It SHALL be shown at full strength and SHALL NOT
touch anything there is to read.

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
- **AND** the motion switch is withdrawn for the rest of the visit

#### Scenario: The device cannot keep up

- **WHEN** the frame budget is exhausted at the lowest simulation level
- **THEN** the page falls back to the still ground
- **AND** the motion switch is withdrawn for the rest of the visit, so a
  restart cannot loop into the same failure

#### Scenario: The still ground is blank water

- **WHEN** the page renders its still ground and the area beside the reading
  column (or, on a phone, below the links) is sampled
- **THEN** some pixels there differ from `--fds-canvas`
- **AND** the test suite fails if none do

#### Scenario: The still ground meets the text

- **WHEN** the still ground is shown, at any size from 320 to 1440 pixels wide and in
  either language
- **THEN** its picture touches neither the name, the sentence, the links nor the
  switches
- **AND** the test suite fails if it does, because unblended text would lose its
  contrast on it for good

#### Scenario: The ink is only on its way

- **WHEN** the page has loaded and the simulation is still starting
- **THEN** plain water is shown, neither the still ground nor an empty canvas

### Requirement: Reduced motion stops the simulation, it does not slow it

Under `prefers-reduced-motion: reduce`, the simulation SHALL render no animation
frames at all, and the still ground SHALL be shown instead — unless the visitor
has started the motion with the page's own switch, which is an answer about this
page and SHALL take precedence over the system setting in both directions.

#### Scenario: A visitor prefers reduced motion

- **WHEN** the page is opened with `prefers-reduced-motion: reduce`
- **AND** no motion choice has been stored
- **THEN** no animation frame is requested
- **AND** the still ground is shown
- **AND** the page's appearance is otherwise identical

#### Scenario: The preference changes while the page is open

- **WHEN** the preference changes to `reduce` during a session
- **AND** no motion choice has been stored or made during this visit
- **THEN** the simulation stops within one frame and the still ground replaces it

#### Scenario: The visitor has started the motion on purpose

- **WHEN** the page is open with `prefers-reduced-motion: reduce`
- **AND** the visitor presses the switch to start the motion
- **THEN** the simulation runs for the rest of this visit
- **AND** nothing is stored, so the next visit follows the system setting again

### Requirement: The background is inert to assistive technology

The background SHALL contribute nothing to the accessibility tree and SHALL
never receive focus.

#### Scenario: A screen reader traverses the page

- **WHEN** the page is read in document order
- **THEN** the background contributes no node
- **AND** the reading order is the name, the sentence, the links and the three
  switches

#### Scenario: The browser has no WebGL

- **WHEN** the page is read in document order without WebGL
- **THEN** the reading order is the name, the sentence, the links and the two
  switches, because the motion switch is not offered

## ADDED Requirements

### Requirement: The visitor can stop and start the motion

The page SHALL offer a motion switch next to the language and appearance
switches, styled and sized like them and focused like them. Its accessible name
SHALL say what pressing it does, from the catalogue in the active language. The
pause SHALL be stored under `frufus.motion` as `off`; starting the motion SHALL
NOT be stored, and SHALL remove a stored pause. A choice pressed during the
visit SHALL win over the system setting for the rest of the visit. Without a
choice the switch SHALL follow `prefers-reduced-motion`.

#### Scenario: The visitor pauses the motion

- **WHEN** the visitor presses the switch while the simulation runs
- **THEN** no further animation frame is requested
- **AND** the canvas is removed and the still ground is shown
- **AND** the content layer stops blending in the same frame
- **AND** the switch is now named for starting the motion

#### Scenario: The visitor starts it again

- **WHEN** the visitor presses the switch while the motion is paused
- **THEN** the simulation starts from empty water, as on a first visit
- **AND** the content layer blends once the first frame is on screen

#### Scenario: The choice outlives the visit

- **WHEN** the visitor pauses the motion and reloads the page on a system that
  allows motion
- **THEN** the simulation does not start

#### Scenario: Storage is unavailable

- **WHEN** reading or writing `localStorage` throws
- **THEN** the switch still pauses and starts the motion for this visit
- **AND** a later change of the system setting does not override that choice
- **AND** the page raises no error
- **AND** on the next visit the system setting decides again

#### Scenario: No choice has been stored

- **WHEN** nothing, `on`, or a value the page did not write, is stored under
  `frufus.motion`, and the switch has not been pressed during this visit
- **THEN** the motion follows `prefers-reduced-motion`, including changes to it
  during the visit
- **AND** nothing is written until the switch is pressed

#### Scenario: The browser has no WebGL

- **WHEN** a WebGL context cannot be created
- **THEN** the motion switch is not rendered
