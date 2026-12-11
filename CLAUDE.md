# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Arthurian Studio is an Electron + React 19 + Vite (electron-vite) editor for games built on the **OAX6 (OpenArthurianX6)** HTML5 RPG runtime. It edits a project's JSON data (appearances, mob types, items, NPCs, object types, assets, scenario, cutscenes) and Tiled-format map chunks, then runs or packages the game by combining the project with a bundled runtime.

## Commands

```
npm install
npm run dev       # electron-vite dev with hot reload
npm run build     # compile to out/ (main, preload, renderer)
npm run preview   # run the production build
npm run dist      # build + electron-builder (NSIS/zip on Windows, dir on mac) into dist/
```

There is no test suite, linter, or `tsconfig.json`; the renderer's TypeScript is only transpiled by Vite, so type errors are not caught by the build. `testProject/testProject.arthurian` is the sample project to open when checking changes by hand.

## Architecture

### Processes
- `src/main/` (CommonJS-style JS, bundled by electron-vite): all filesystem access. `index.js` holds every `ipcMain.handle` (open/create project, save-data, load-file, list-files, run-project, build-project, templates/runtimes, recent projects). `menu.js` builds the native menu, which sends `menu-action` strings to the renderer rather than acting itself.
- `src/preload/index.js`: exposes `window.electron.*` via `contextBridge`. A new IPC channel needs changes in main, preload, and `src/renderer/global.d.ts`.
- `src/renderer/`: React UI. `App.tsx` owns navigation (`activeTab: menuTabId`, defined in `components/Sidebar.tsx`), modal edit state, and the save/run/build handlers. Global project state is a single `ProjectData` object in `ProjectContext.tsx` (types in `src/renderer/types/`, keep them in sync with the JSON).

### Projects, runtimes, templates
- A project is a folder with a `*.arthurian` JSON file (pointing at `data/*.json` files, tile size, `runtimeCode`), plus `data/`, `maps/` (Tiled JSON chunks), and `res/` (images).
- `runtimes/runtimes.json` lists bundled runtimes (currently `oax6-nightly`: a prebuilt `oax6.js` plus base `scenario/*.json`). `templates/templates.json` lists new-project templates (`lawOfVirtue` demo, `empty`). Both ship as `extraResources`; use `getAssetPath()` in main to resolve them in dev vs. packaged builds.

### Data cascade (important)
`src/main/dataMerge.js` merges every data file in layers: the runtime's `scenario/*.json` is the base, the project's `data/*.json` overlays it. List entries are matched by the first identity field all entries share (`id`, then `key`, then `name`) and the project entry replaces the whole runtime entry; anything the project doesn't mention is inherited.
- On open, editors get the project's own entries; `runtimeData` (raw runtime files) is passed along so the UI can show inherited runtime entries as overridable (see `AssetPreview.tsx`). `scenario` is the exception: it's handed to the editor already merged with runtime defaults. Tilesets are derived from merged `assets` entries with `type: 'spritesheet'`.
- The runtime keeps only engine-generic data (UI assets, default config); game content such as the player avatar NPC belongs in templates/projects.
- The map editor paints only with the special tilesets the runtime binds (terrain, items), drawn from the assets with those keys, not from image paths embedded in the map file.

### Run and build
`assembleProject()` copies the runtime into a staging dir, merges `data/` into `scenario/`, copies `maps/` → `scenario/maps/` and `res/` → `assets/`, and injects `scenario.config.windowTitle` into `index.html`.
- **Run**: stages to `<temp>/arthurian-run-tmp`, serves it with `staticServer.js` on a free port, and opens it in a second BrowserWindow.
- **Build**: stages, writes a minimal Electron `package.json`/`main.js`, then spawns a generated utility script under an external Node (`findNodeExecutable.js`, overridable with `ARTHURIAN_NODE_PATH`) that runs `@electron/packager`; progress comes back via a status file and the `build-status` IPC event.

### Saving
Save is per-tab in `App.handleSave`: the active tab decides which project data file is written (scenario, cutscenes, world-config, and world-maps all write `scenario.json`). Maps are saved separately by `TileMapEditor.tsx` / `EditMapChunkModal.tsx`. `mapStructure.json` (default layers for new chunks) and `mapObjectTypes.json` (object types per layer category) in the renderer drive the map editor.

## Source control

Never stage or commit changes unless the user explicitly tells you to. Finishing a task does not imply permission to commit; wait for a separate "commit" or "stage" instruction.

## Notes
- `next-up.md` is the running to-do / done list for features; check it for in-flight design decisions.
- `docs/quickstart.md` is the user-facing guide; `Quickstart.tsx` is a separate hand-written in-app version, so keep both in step.
- `tmp/` and `out/` are generated and gitignored.
