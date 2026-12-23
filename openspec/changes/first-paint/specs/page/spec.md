## ADDED Requirements

### Requirement: The page is there without its script

The delivered HTML SHALL contain the name, the sentence and the three links, readable
and usable before the script has run and if it never does.

#### Scenario: JavaScript is switched off

- **WHEN** the page is opened without JavaScript
- **THEN** the name, the sentence and the three links are shown in German, with the
  still ground
- **AND** no switch is shown, because none would work

#### Scenario: The script does not arrive

- **WHEN** the page's script cannot be loaded
- **THEN** the name, the sentence and the links are shown in the visitor's language

#### Scenario: The app takes over

- **WHEN** the script has run
- **THEN** the page is replaced without the name, the sentence or the links moving
