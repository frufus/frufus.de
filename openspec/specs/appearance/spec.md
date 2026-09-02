# appearance Specification

## Purpose
Defines how the page chooses between light and dark, how a visitor overrides
that choice, and what the choice is allowed to touch.

## Requirements

### Requirement: The two appearances are of equal rank

Neither appearance SHALL be a variant of the other. The page ships both, and the
choice is expressed by setting `data-theme` on the document — never by a
component branching on which appearance it is in.

#### Scenario: No choice has been made

- **WHEN** the page is opened with no stored preference
- **THEN** the system preference decides
- **AND** the design system's own media-query defaults are what apply

#### Scenario: A visitor chooses an appearance

- **WHEN** the appearance switch is used
- **THEN** `data-theme` is set on the document root to `light` or `dark`
- **AND** that choice wins over the system preference in both directions

#### Scenario: A component is given the appearance

- **WHEN** any component receives the current appearance as a prop
- **THEN** the enforcement check fails and names the component

### Requirement: A chosen appearance survives a reload

The choice SHALL be stored on the visitor's device and reapplied before the
first paint.

#### Scenario: A visitor returns

- **WHEN** the page is opened again in the same browser after a choice was made
- **THEN** the chosen appearance applies
- **AND** no flash of the other appearance is visible before it does

#### Scenario: Storage is unavailable or empty

- **WHEN** the stored value cannot be read, or holds anything other than `light`
  or `dark`
- **THEN** the system preference decides
- **AND** nothing throws

### Requirement: The switch reaches everything, including the background

Changing the appearance SHALL repaint the page's surfaces, its text, its focus
rings and the background alike, with no reload.

#### Scenario: A visitor switches appearance while the ink is in motion

- **WHEN** the appearance changes
- **THEN** the primitives and the background both render in the new appearance
- **AND** the simulation is not recreated
