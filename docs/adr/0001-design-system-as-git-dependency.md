# ADR-0001: `@frufus/design-system` as a commit-pinned git dependency

Status: accepted · Date: 2026-09-01 · Affects: project setup

## Context

The `web` profile requires the interface to be built on
`@frufus/design-system`, and the package documents its wiring as four CSS
lines that assume an ordinary install:

```
@import 'tailwindcss';
@source '../node_modules/@frufus/design-system/src';
@import '@frufus/design-system/tokens.css';
@import '@frufus/design-system/registers.css';
```

The package is **not published to a registry**. `npm view @frufus/design-system`
answers `E404`. Its source lives at `github.com/frufus/design-system`, version
`0.1.0`, and it ships source rather than a bundle: `files: ["src"]`, with
`exports` pointing at `src/index.ts`, `src/tokens.css` and `src/registers.css`.
The `@source` line above depends on those files existing at exactly that path
inside `node_modules`, so whatever install method is chosen must reproduce that
layout — not merely make the module resolvable.

The design system is also under active development. Its visual identity is
what this project inherits, so an unnoticed change to a token value is a change
to this site's appearance.

## Decisions

1. **Install from git, pinned to a commit SHA**
   (`github:frufus/design-system#76c3312f…`), rather than from a registry.

   *Rejected: publishing the package to npm first.* That is the right long-term
   answer and this ADR does not argue against it — but it is a decision about
   the design system, taken in that repository, with its own release process,
   scope and name-squatting question. Blocking this site on it would let a
   one-page personal website drive a publishing decision for a shared library.
   When the package is published, this dependency becomes a version range and
   this ADR is superseded.

   *Rejected: a private registry.* Infrastructure with a running cost and an
   auth story, for exactly one consumer.

2. **A commit SHA, not a branch or a tag.**

   *Rejected: `#main`.* npm caches a branch reference by resolved commit, so a
   colleague, a fresh clone or CI can install a different tree than this
   machine did, with nothing in the lockfile that says so. A moving reference
   for the source of every colour on the page turns a design change into an
   install-time surprise.

   *Rejected: a version tag.* The repository carries no tags today, and adding
   one is again a decision belonging to that repository.

3. **The dependency spec stays host-agnostic** (`github:owner/repo#sha`), so
   npm may resolve it over SSH where a key exists and fall back to HTTPS where
   one does not.

   *Rejected: pinning `git+ssh://`.* It would make the project uninstallable on
   any machine without a GitHub SSH key, including CI, for no benefit — the
   repository is publicly readable over HTTPS.

## Consequences

**Easy.** The four documented CSS lines work unchanged: npm honours `files`
when packing from git, so `node_modules/@frufus/design-system/src` contains
`tokens.css`, `registers.css`, the components and the two vendored `woff2`
faces, exactly as an npm install would. No workspace, no link step, no path
that only resolves on one machine.

**Hard.** Upgrading is manual and deliberate: change the SHA, install, run the
tests, look at the page. There is no `npm outdated` signal and no changelog to
read — the diff between two commits of the design system is the changelog.

**Must stay true.** The GitHub repository stays readable over HTTPS; the
package keeps shipping source with `files: ["src"]` and the same `exports` map;
and its peer requirements (Vue `^3.5`, Tailwind `^4.0`) stay satisfied here. If
the package ever ships a build artefact instead of source, the `@source` line
and this ADR both need revisiting.

npm reports `skipping integrity check for git dependency` on install. That is
expected for git dependencies and is the price of the SHA pin: the commit is
the integrity guarantee.
