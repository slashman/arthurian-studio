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

There is no test suite, linter, or `tsconfig.json`; the renderer's TypeScript is only transpiled by Vite, so type errors are not caught by the build. To check changes by hand, create a project from the `lawOfVirtue` template (File > New Project) and open it.

## Architecture

### Processes
- `src/main/` (CommonJS-style JS, bundled by electron-vite): all filesystem access. `index.js` holds every `ipcMain.handle` (open/create project, save-data, load-file, list-files, run-project, build-project, templates/runtimes, recent projects). `menu.js` builds the native menu, which sends `menu-action` strings to the renderer rather than acting itself.
- `src/preload/index.js`: exposes `window.electron.*` via `contextBridge`. A new IPC channel needs changes in main, preload, and `src/renderer/global.d.ts`.
- `src/renderer/`: React UI. `App.tsx` owns navigation (`activeTab: menuTabId`, defined in `components/Sidebar.tsx`), modal edit state, and the save/run/build handlers. Global project state is a single `ProjectData` object in `ProjectContext.tsx` (types in `src/renderer/types/`, keep them in sync with the JSON).

### Projects, runtimes, templates
- A project is a folder with a `*.arthurian` JSON file (pointing at `data/*.json` files, tile size, `runtimeCode`), plus `data/`, `maps/` (Tiled JSON chunks), and `res/` (images).
- `runtimes/runtimes.json` lists bundled runtimes (currently `oax6-nightly`: a prebuilt `oax6.js`, a `manifest.json`, and `scenario/scenario.json` — the only data file the runtime still provides). An entry's optional `maxFloors` is how many floors per map that runtime loads (read by `hooks/useMaxFloors.ts`, default 3). `templates/templates.json` lists new-project templates (`lawOfVirtue` demo, `empty`), each declaring the runtime it was built for (`runtimeCode`/`arthurianVersion`) and its own version (`projectVersion`) in its `project.arthurian`. Both ship as `extraResources`; use `getAssetPath()` in main to resolve them in dev vs. packaged builds.
- A runtime's `manifest.json` (`requiredAssets: [{ key, type }]`) is the contract a template must satisfy to run on it — the actual keys `oax6.js` references directly (`dialogBack`, `pixeled`, `mobs`, etc.). It carries no files or JSON entries itself; it's a checklist, not a fallback.
- The runtime's `assets/` folder holds one font, `FutharkAdapted.ttf` (SIL OFL 1.1; its license text sits beside it as `FutharkAdapted-OFL.txt`) — loaded by `oax6.css`'s `@font-face` rule, a raw CSS reference that bypasses the asset-key/Phaser-loader system (and templates) entirely. Every other asset the engine needs goes through a template's own `res/` + `assets.json` instead.

### Data cascade (important)
`src/main/dataMerge.js` only ever merges one file: `scenario.json`. The runtime's `scenario/scenario.json` is the base layer (default config, starting state); the project's `data/scenario.json` overlays it — plain objects merge key by key, lists of identified entries (matched by `id`, then `key`, then `name`) merge by identity, everything else is replaced by the overlay. It's handed to the editor already merged with runtime defaults, and merged again at assembly time, so a partial project file still has every field the UI/engine expects.
- Every other data file (`mobTypes`, `appearances`, `items`, `npcs`, `objectTypes`, `assets`) is pure project/template content — the runtime declares none of it, and none of it is ever merged, in the editor or at assembly time. A template fully declares every asset it needs, including generic engine UI assets like `dialogBack`/`title`/fonts, with the backing files physically shipped in its own `res/`. A new project is just a straight copy of the template; its `assets.json` is exactly what the template declared. Tilesets shown in the editor are derived purely from the project's own `assets` entries with `type: 'spritesheet'`.
- `create-project` never shares a folder between projects: it uses the picked folder only if empty, else a subfolder named after the project (`src/main/newProjectDir.js`).
- `create-project` checks (warns, doesn't block) that the chosen template/runtime pair actually matches: the `runtimeCode`/`arthurianVersion` in the template's `project.arthurian` against the runtime picked, and the template's `assets.json` against the runtime's `manifest.json` `requiredAssets` (see `checkTemplateRuntimeCompatibility` in `src/main/index.js`). A mismatch returns warnings alongside the created project's path; the project is created either way. It also writes Studio's own version into the new project as `studioVersion`, a record of what created it; templates don't declare one. The template's `projectVersion` is recorded as `templateVersion`, and the new project's own `projectVersion` starts at 0.1.0.
- The map editor paints only with the special tilesets the runtime binds (terrain, items), drawn from the project's own assets with those keys, not from image paths embedded in the map file.

### Run and build
`assembleProject()` copies the runtime into a staging dir, copies `data/` into `scenario/` as-is then re-merges just `scenario.json` with the runtime's, copies `maps/` → `scenario/maps/` and `res/` → `assets/`, and injects `scenario.config.windowTitle` into `index.html`.
- **Run**: stages to `<temp>/arthurian-run-tmp`, serves it with `staticServer.js` on a free port, and opens it in a second BrowserWindow.
- **Build**: stages, writes a minimal Electron `package.json`/`main.js`, then spawns a generated utility script under an external Node (`findNodeExecutable.js`, overridable with `ARTHURIAN_NODE_PATH`) that runs `@electron/packager`; progress comes back via a status file and the `build-status` IPC event.

### Saving
Save is per-tab in `App.handleSave`: the active tab decides which project data file is written (scenario, cutscenes, world-maps, and chunks created from the map editor all write `scenario.json`). Maps are saved separately by `TileMapEditor.tsx`, and new or cloned map files are written by `hooks/useMapFiles.ts`. `mapStructure.json` (default layers for new chunks) and `mapObjectTypes.json` (object types per layer category) in the renderer drive the map editor.

## Source control

Never stage or commit changes unless the user explicitly tells you to. Finishing a task does not imply permission to commit; wait for a separate "commit" or "stage" instruction.

## Notes
- `next-up.md` is the running to-do / done list for features; check it for in-flight design decisions.
- `docs/quickstart.md` is the user-facing guide; `Quickstart.tsx` is a separate hand-written in-app version, so keep both in step.
- `tmp/` and `out/` are generated and gitignored.
