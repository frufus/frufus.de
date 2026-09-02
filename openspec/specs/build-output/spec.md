# build-output Specification

## Purpose
Defines what `npm run build` has to produce for a deployment that is a person
copying a directory onto a server over FTP — no build step on the host, no
rewrite rules, no environment.

## Requirements

### Requirement: The built directory works wherever it is uploaded

The build SHALL reference its own assets relatively, so the same output works at
a domain root and in a subdirectory without being rebuilt.

#### Scenario: The output is uploaded to a subdirectory

- **WHEN** the built directory is served from a path other than the root
- **THEN** the page loads, and its stylesheet, script and font files all resolve

#### Scenario: An absolute asset path is introduced

- **WHEN** the built HTML references an asset by a path beginning with a slash
- **THEN** the build check fails and names the reference

### Requirement: The build fetches nothing at runtime

The page SHALL make no network request beyond the files that were uploaded with
it. No CDN, no font host, no analytics, no embed.

#### Scenario: The page is opened with a network that blocks everything else

- **WHEN** the page is loaded with all external origins unreachable
- **THEN** it renders completely, in its typefaces, with the background running

#### Scenario: An external origin is introduced

- **WHEN** any built file references an origin other than the page's own
- **THEN** the build check fails and names the origin and the file

### Requirement: The typefaces are the vendored ones

The build SHALL emit the two subset variable fonts that the design system ships,
and SHALL reference no other face.

#### Scenario: A build is inspected

- **WHEN** the built output is listed
- **THEN** it contains both `woff2` files from the design system
- **AND** the stylesheet references only those two faces and their fallback
  stacks

### Requirement: A build carrying a placeholder is not releasable

Where a real value is not yet known — a mail address, a profile URL — the
source SHALL carry an explicit placeholder, and a check SHALL fail
while one is present.

#### Scenario: A placeholder remains at build time

- **WHEN** the placeholder check runs against the source
- **THEN** it fails and names every remaining placeholder and its file

#### Scenario: Every placeholder has been replaced

- **WHEN** no placeholder remains
- **THEN** the check passes and the build is releasable
