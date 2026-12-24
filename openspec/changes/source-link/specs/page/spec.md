## MODIFIED Requirements

### Requirement: The page names its author and offers three ways onward

The page SHALL show a name, one sentence, and exactly three link rows — GitHub,
mail and LinkedIn — each an activation target of at least 44 by 44 pixels. One word
of the sentence SHALL lead to the page's own source.

#### Scenario: A visitor reaches for a link on a phone

- **WHEN** a link row is tapped anywhere within its row
- **THEN** the link activates
- **AND** the row's activation area is at least 44 pixels tall

#### Scenario: A visitor wants to see how the page is made

- **WHEN** the linked word in the sentence is activated
- **THEN** the source opens in a new tab
- **AND** a screen reader announces where it leads, not only the word

#### Scenario: A link's destination is not yet known

- **WHEN** the project builds while any outbound destination is still a
  placeholder
- **THEN** the placeholder check fails and names the destination that is missing
