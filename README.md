# frufus.de

My personal website: a name, one sentence, three links, and ink sinking through water behind them.

![A drop of ink, taken from the simulation](src/background/still-ink.webp)

**[frufus.de](https://frufus.de)**

## The ink

The ink is not a video. It is a simulation that runs in your browser, and no two drops are alike.

- **Water** is an incompressible flow on a three-dimensional grid: advection, viscosity, pressure.
- **Ink** is a heavier liquid in it. Each drop is made of nested layers that the flow stretches and folds. A layer keeps its amount of ink, so it gets paler as it spreads.
- **Darkness** is the amount of ink along the line of sight. There is no blur, and a drop does not follow an animation.
- **Links** make the ink move aside. Point at one, and clear water streams in along the row. This works on WebGPU only.

It runs on WebGPU, without a graphics library. Browsers without WebGPU get an earlier WebGL 2 version. Where neither works, or when your system asks for reduced motion, the page shows a still drop.

The page times your graphics card at the start and picks one of five levels of detail. While it runs, the drawing effort follows the load.

## The page

- German and English, both written by hand
- Light and dark; the ink takes its colours from the same design tokens as the text
- Name, sentence and links are in the HTML, so they work without JavaScript
- No tracking, and nothing loaded from third parties

Built with Vue 3, TypeScript, Vite, Tailwind CSS and my own [design system](https://github.com/frufus/design-system).

## Development

```bash
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | Type check, build, and write the page into `dist/index.html` |
| `npm run preview` | Serve the build |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end tests with Playwright |
| `npm run lint` | ESLint and the project's own checks |
| `npm run check:release` | Check the build before uploading it |

`dist/` is static and works from any directory.

## Where things are

```
src/simulation/webgpu/   The simulation on WebGPU
src/simulation/tank.ts   The WebGL 2 version, fixes only
src/background/          Runs the ink: drops, level of detail, still picture
src/components/          The page
openspec/                Specs and the reasoning behind each change
docs/design/             The original design drafts
```

`openspec/changes/` also records what was tried and thrown away, which is often the more interesting part.
