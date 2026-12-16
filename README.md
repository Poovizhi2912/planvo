# Atelier Plan 3D (buildApp)

Single-page architectural layout editor: shared **2D plan** and **3D model**, inspector, JSON/GLB export, and first-person **explore** mode.

This repo implements the **editor slice** of the broader [Buildora](https://github.com) product (auth, projects API, collaboration, AI blueprint, DXF, and room planner live in the full stack elsewhere).

## Quick start

```bash
npm install
npm run dev
```

Open the URL Vite prints (default port 5173).

## Features

| Area | Included |
|------|----------|
| Scene model | Versioned `SceneDocument` (levels, walls, rooms, structure, openings, stairs, roofs, assets) |
| 2D plan | Draw/edit walls, rooms, columns, beams, stairs, assets; measure; select + Delete; door/window on walls |
| 3D view | Extruded geometry, ortho/perspective orbit, section clip, priority picking |
| Explore | First-person walk (WASD) from toolbar — Buildora-style walkthrough |
| History | **Ctrl+Z** / **Ctrl+Y** (Cmd+Z / Cmd+Shift+Z on Mac) |
| I/O | Export/import JSON, export GLB |

## Not in this repo (full Buildora)

- Backend, login, project dashboard, Socket.IO collaboration
- DXF overlay, AI blueprint pipeline
- Room planner (`/planner`), project versioning API
- Automated tests (add with `vitest` when needed)

See your Buildora architecture notes for the full phased roadmap.

## Layout

```
src/
  model/       types, sample scene, summaries
  store/       sceneStore + uiStore (Zustand)
  geometry/    wall segments, plan math
  export/      JSON + GLB
  components/  toolbar, sidebars, 2D SVG, 3D R3F, explore controller
```

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run build` | Typecheck + production build |
| `npm run lint` | ESLint |