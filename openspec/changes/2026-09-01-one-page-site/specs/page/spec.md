## Purpose

Defines what the page shows, in what order a visitor meets it, how the imprint
is reached, and the one guarantee that everything else on the page is arranged
around: no readable text ever sits on a ground whose contrast has not been
measured against the worst case the background can produce.

## ADDED Requirements

### Requirement: The page is one screen

The site SHALL consist of a single screen with no navigation and no second
route. Everything a visitor can reach either sits on that screen or is an
external destination.

#### Scenario: A visitor arrives at the site

- **WHEN** the page is opened at any viewport size
- **THEN** the name, the sentence and the three links are all present without
  scrolling on a viewport of at least 390 by 640 pixels
- **AND** no in-page navigation control is offered

#### Scenario: A visitor requests a path that does not exist

- **WHEN** any path other than the root is requested
- **THEN** the site does not depend on a rewrite rule to answer it, because it
  declares no client-side routes at all

### Requirement: No text sits on an unmeasured ground

Every readable text on the page SHALL rest on a ground whose coverage is at
least the value of the reading-ground token, and that value SHALL be derived by
measurement against the densest colour the background can render — not against
the page's base colour.

#### Scenario: The floor is computed

- **WHEN** the measurement script runs
- **THEN** it composites the densest ink colour under the reading ground at
  increasing coverage
- **AND** it reports the smallest coverage at which every text colour used on
  the page reaches 4.5:1 against the result, in both appearances
- **AND** the reading-ground token's committed value is greater than or equal to
  that number

#### Scenario: The committed token drifts below the measured floor

- **WHEN** the token's value is lowered below what the script reports
- **THEN** the test suite fails and names both the committed value and the
  measured floor

#### Scenario: A text element is placed outside the reading ground

- **WHEN** any element carrying readable text renders outside the region the
  reading ground covers
- **THEN** the test suite fails and names that element

### Requirement: The reading ground follows the viewport's free space

The reading ground SHALL thin toward the area the ink occupies, and that
direction SHALL follow the viewport: horizontally where there is free width
beside the reading column, vertically where there is not.

#### Scenario: A wide viewport

- **WHEN** the viewport is wide enough for a reading column and free space
  beside it
- **THEN** the ground is fully covering over the column and thins toward the
  opposite side

#### Scenario: A narrow viewport

- **WHEN** the viewport has no free width beside the reading column
- **THEN** the ground thins downward instead, and the content occupies the upper
  portion of the screen
- **AND** the measured floor still holds under every text element

### Requirement: The page names its author and offers three ways onward

The page SHALL show a name, one sentence, and exactly three outbound links —
GitHub, mail and LinkedIn — each an activation target of at least 44 by 44
pixels.

#### Scenario: A visitor reaches for a link on a phone

- **WHEN** a link row is tapped anywhere within its row
- **THEN** the link activates
- **AND** the row's activation area is at least 44 pixels tall

#### Scenario: A link's destination is not yet known

- **WHEN** the project builds while any outbound destination is still a
  placeholder
- **THEN** the placeholder check fails and names the destination that is missing

### Requirement: The imprint is reachable without leaving the page

The imprint SHALL open in a modal dialog built on the platform `dialog` element,
and SHALL be reachable and dismissable by keyboard alone.

#### Scenario: A visitor opens the imprint

- **WHEN** the imprint control is activated
- **THEN** a modal dialog opens, focus moves into it, and the rest of the page
  is inert

#### Scenario: A visitor dismisses the imprint

- **WHEN** Escape is pressed while the dialog is open
- **THEN** the dialog closes and focus returns to the control that opened it

#### Scenario: The imprint's required details are not yet known

- **WHEN** the project builds while the imprint still contains placeholder text
- **THEN** the placeholder check fails and names it
