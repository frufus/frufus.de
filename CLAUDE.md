# CLAUDE.md

frufus.de is a personal one-page website: a name, one sentence and three links
over a full-bleed ink-in-water simulation, in German and English.

**The binding project truth is `openspec/config.yaml`.** Product, non-negotiables,
tech stack and domain vocabulary live in its `context:` block. Current
requirements are the capability specs under `openspec/specs/`; anything under
`openspec/changes/` is proposed, not built.

## Commands

```
npm run dev        # Vite dev server
npm run test       # Vitest
npm run test:e2e   # Playwright
npm run lint       # ESLint
npm run typecheck  # vue-tsc
npm run format     # Prettier
```

## Design system

The interface is built on `@frufus/design-system`: tokens, primitives and the
two stylesheets it documents. Do not redeclare a colour, a control height, a
radius or a focus ring — take them from it. New components go through the
`component` skill, which decides whether they belong here or there.

It is installed as a git dependency pinned to a commit, because it is not
published to a registry — see `docs/adr/0001-design-system-as-git-dependency.md`.
Moving to a newer commit is a deliberate act, not an install-time surprise.

## The background is not a decoration you can ignore

The simulation is a small tank of water in three dimensions, written for WebGL 2
without a library. It reads its colours from design tokens, so it repaints with
the appearance like everything else. Its look was approved on real devices: a
change to `src/simulation/` that alters the picture needs a fresh look there. Two
rules it must keep, and which the tests assert: the page is complete and
legible without WebGL and under `prefers-reduced-motion`, and no text ever
sits on a ground whose coverage has not been measured.

## Directories

```
src/               Application code
src/simulation/    The simulation of ink in water and its shaders
openspec/          Binding specs and change proposals
docs/adr/          Architecture decisions
docs/design/       .dc.html artboards - the binding visual handoff
tests/             Unit and end-to-end tests
```
