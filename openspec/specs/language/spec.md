# language Specification

## Purpose
Defines German and English as two written versions of the page rather than an
original and a translation, how one is chosen, and the rule that keeps the page
from acquiring a string that lives outside the catalogues.

## Requirements

### Requirement: No user-facing string lives outside the catalogues

Every word a visitor can read SHALL come from a message catalogue. A literal
user-facing string in a component or a template is a defect.

#### Scenario: A string is added to a component

- **WHEN** readable text appears in a template or a component outside a message
  lookup
- **THEN** the enforcement check fails and names the file and the string

#### Scenario: A catalogue is missing a key the other one has

- **WHEN** the two catalogues are compared
- **THEN** the test fails and names every key present in one and absent in the
  other

### Requirement: Neither language is a fallback for the other

Both catalogues SHALL be complete. Neither is generated from the other, and
there is no fallback chain that would let a missing German string render in
English or the reverse.

#### Scenario: A key is missing at runtime

- **WHEN** a lookup finds no message for the active language
- **THEN** the build has already failed at the completeness check, so this state
  is unreachable in a released build

### Requirement: The language is chosen, and the choice is visible

The page SHALL offer a switch between the two languages, SHALL reflect the
active one in the document's `lang` attribute, and SHALL start from the
visitor's browser preference where no choice has been stored.

#### Scenario: A visitor arrives with a German-preferring browser

- **WHEN** the page is opened with no stored language and a browser preferring
  German
- **THEN** the German catalogue is used
- **AND** the document's `lang` attribute is `de`

#### Scenario: A visitor arrives with any other preference

- **WHEN** the page is opened with no stored language and a browser preferring
  anything other than German
- **THEN** the English catalogue is used
- **AND** the document's `lang` attribute is `en`

#### Scenario: A visitor switches language

- **WHEN** the language switch is used
- **THEN** every readable string on the page changes, including the imprint
  dialog and the accessible names of the switches themselves
- **AND** the document's `lang` attribute changes with it
- **AND** the choice survives a reload

### Requirement: Switching language does not change the layout's promises

The page SHALL hold its legibility and target-size guarantees in both languages,
including where a translated string is longer than its counterpart.

#### Scenario: The longer of the two sentences renders

- **WHEN** the page renders in the language whose sentence wraps to more lines
- **THEN** every text element still rests on the measured reading ground
- **AND** no link row falls below its 44 pixel activation area
