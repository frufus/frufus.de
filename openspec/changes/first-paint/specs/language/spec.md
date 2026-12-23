## MODIFIED Requirements

### Requirement: The language is chosen, and the choice is visible

The page SHALL offer a switch between the two languages, SHALL reflect the
active one in the document's `lang` attribute, and SHALL start from the
visitor's browser preferences, in their order, where no choice has been stored.

#### Scenario: A visitor arrives with a German-preferring browser

- **WHEN** the page is opened with no stored language and German comes before
  English in the browser's list, or English is not in it
- **THEN** the German catalogue is used
- **AND** the document's `lang` attribute is `de`

#### Scenario: A visitor prefers English and also reads German

- **WHEN** the page is opened with no stored language and English comes before
  German in the browser's list
- **THEN** the English catalogue is used
- **AND** the document's `lang` attribute is `en`

#### Scenario: A visitor arrives with any other preference

- **WHEN** the page is opened with no stored language and neither language is in
  the browser's list
- **THEN** the English catalogue is used
- **AND** the document's `lang` attribute is `en`

#### Scenario: A visitor switches language

- **WHEN** the language switch is used
- **THEN** every readable string on the page changes, including the imprint
  dialog and the accessible names of the switches themselves
- **AND** the document's `lang` attribute changes with it
- **AND** the choice survives a reload
