## MODIFIED Requirements

### Requirement: The page is complete without WebGL

Where a WebGL context cannot be obtained, the page SHALL render its content in
full and present a still ground drawn from the same tokens. The still ground
SHALL be a picture of ink — never blank water — placed where the moving ink
would be: beside the reading column on wide screens, below the links on a
phone. Its densest point SHALL NOT exceed `--site-still-ink-max`.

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

#### Scenario: The still ground holds more ink than the ceiling allows

- **WHEN** the still ground's opacity is anything other than
  `var(--site-still-ink-max)`, or the light or dark value behind it exceeds
  that appearance's ceiling as `tools/measure-reading-ground.mjs --still`
  measures it
- **THEN** the test suite fails, because the contrast floors of the unblended
  text were measured against that ceiling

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

### Requirement: Drops land beside the reading column on wide screens

From a viewport width of 48rem, every drop SHALL enter to the right of the
reading column's right edge, and SHALL lean toward the column more often than
away from it, so that plumes reach the text with their outer veil rather than
with their head. The edge SHALL be measured from the rendered column, not assumed, and
SHALL be measured again when the viewport changes size. Below 48rem the column
spans the width, and drops SHALL enter across it as before.

#### Scenario: A drop enters on a desktop viewport

- **WHEN** a drop is spawned on a viewport of 1440 by 900 pixels
- **THEN** its entry point lies to the right of the reading column's right edge
  plus a margin
- **AND** no further right than nine tenths of the width

#### Scenario: A drop enters on a tablet

- **WHEN** a drop is spawned on a viewport between 768 and 900 pixels wide
- **THEN** its head enters at least the margin — no less than the head's own
  visible radius — to the right of the column,
  even if the screen edge cuts the plume

#### Scenario: The window is resized

- **WHEN** the viewport is resized while the simulation runs
- **THEN** the next drop is placed against the column edge measured after the
  resize

#### Scenario: A drop enters on a phone

- **WHEN** a drop is spawned below 48rem
- **THEN** it may enter anywhere across the column, as before
- **AND** its head opens below the links
- **AND** its strand hangs only above the waterline, so neither the sentence
  nor a link row carries ink in the first five seconds

### Requirement: Some drops fall through the name
Every third drop, starting with the second, SHALL fall through the name: its
thread leaves the top edge over the name's right half and crosses the
letters, while its head opens in the water like any other drop's. On a phone
this SHALL begin with the fifth drop.


#### Scenario: A drop falls through the name

- **WHEN** the second drop is spawned on a viewport of 1440 by 900 pixels
- **THEN** its thread crosses the name's letters
- **AND** its head opens to the right of the reading column plus the margin,
  so no dense ink comes to rest on the sentence or the links

### Requirement: The ink is on screen within the decision window

The second drop SHALL follow the first within three seconds, so that a visitor
who decides in about five seconds has seen ink below the waterline. Every later
drop SHALL keep the sketch's interval.

#### Scenario: The page has been open for five seconds

- **WHEN** five seconds of animation have run
- **THEN** two drops have been spawned
- **AND** the third is scheduled no sooner than nine seconds after the second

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

### Requirement: The ink enters the water at the waterline

A drop's head — the ink that blooms into a cloud — SHALL enter just below the
waterline, measured from the rendered page and measured again on resize, so
that the head's visible edge does not rise above the line. Above the line only
the thin thread trailing it SHALL appear, entering from the top edge.

#### Scenario: A drop falls

- **WHEN** a drop enters
- **THEN** its head is centred below the waterline by its own visible radius
- **AND** its thread is injected at the top edge
- **AND** a thin strand joins the top edge to the head while the drop lasts, so
  the first ink reads as a drop rather than a stain

#### Scenario: The window is resized

- **WHEN** the viewport changes height or the line moves with the layout
- **THEN** the next drop's head enters below the line's new height

#### Scenario: The line cannot be measured

- **WHEN** the waterline element is missing or outside the viewport
- **THEN** the head enters at the top edge, as in the sketch
