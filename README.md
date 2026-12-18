# Arthurian Studio

Arthurian Studio is an editor for making games on the [OpenArthurianX6 (OAX6)](https://openarthuriancom.wordpress.com/) HTML5 RPG engine. It edits a project's data (creatures, NPCs and their dialogs, items, interactable objects, cutscenes, tilesets and assets, scenario settings) and its Tiled-format maps, then runs the game for testing or packages it as a standalone application.

## Download

Get the latest release from the [Releases page](https://github.com/slashman/arthurian-studio/releases):

- **Windows**: the installer (`Arthurian Studio Setup x.y.z.exe`), or the portable `.zip`.
- **macOS**: an app folder build.

The releases are not code-signed, so Windows SmartScreen may warn you ("More info" then "Run anyway") and macOS may ask you to allow the app in System Settings under Privacy & Security.

**Building games needs Node.js.** Running a game from Studio works out of the box, but packaging a standalone build uses a Node.js installation on your machine. Install it from [nodejs.org](https://nodejs.org/), or point the `ARTHURIAN_NODE_PATH` environment variable at your `node` binary.

## Making your first game

1. Start Studio and choose **New Project** (or `Ctrl+N`).
2. Pick a template:
   - **Law of Virtue (demo)**: a complete sample game, with maps, NPCs, dialogs and items, to explore and modify.
   - **Empty**: a blank project with only what the engine needs.
3. Use the sidebar to edit your game: the world and its maps, tilesets, creatures, NPCs, items, interactables, cutscenes, and the **Project** page (window title, starting position, player character, version, game icon).
4. Press **Run** (`F5`) to play it in a separate window. Errors appear in a panel at the bottom of the game window.
5. Press **Build** (`Ctrl+B`) to package it as a standalone application. Choose an output folder when asked.

The in-app **Help > Quickstart** page and the [quickstart guide](docs/quickstart.md) describe each section of the editor.

### Project layout

A project is a folder with a `*.arthurian` file and:

- `data/`: JSON files for appearances, creatures, items, NPCs, interactables, assets and the scenario.
- `maps/`: map chunks in Tiled JSON format.
- `res/`: images and sounds.

Each project needs its own folder. If the one you choose for a new project isn't empty, Studio creates a subfolder in it with the project's name.

A new project is a plain copy of its template, so everything in it is yours to change.

## Licenses and credits

- Arthurian Studio is released under the [MIT License](LICENSE). The OAX6 runtime it bundles is MIT as well.
- Template assets have their own licenses. The Law of Virtue template's graphics and audio are credited in [`templates/lawOfVirtue/CREDITS.md`](templates/lawOfVirtue/CREDITS.md) (Denzi's tilesets and the team's original art under CC-BY-SA 3.0, the runic font under the SIL Open Font License). That file is copied into every project made from the template and next to every game you build from it. Keep it with your game when you distribute it.

## Building from source

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/) (usually bundled with Node.js)

### 1. Clone the repository
```bash
git clone https://github.com/slashman/arthurian-studio.git
cd arthurian-studio
```

### 2. Install dependencies
```bash
npm install
```

### 3. Run the application in development mode
```bash
npm run dev
```

### Available scripts

- `npm run dev`: Starts the application with hot-reloading for development.
- `npm run build`: Compiles the application for production.
- `npm run preview`: Previews the production build.
- `npm run dist`: Builds and packages the installers into `dist/`.

## Project Structure

The project follows an Electron + React (Vite) structure:

- `src/main`: Electron main process logic.
- `src/preload`: Preload scripts for bridging the main and renderer processes.
- `src/renderer`: React-based UI components and application logic.
  - `components/`: UI components like `AppearanceCanvas`, `ProjectLoader`, etc.
  - `types/`: Split TypeScript interfaces for different project entities (NPCs, Items, etc.).
  - `ProjectContext.tsx`: React Context for global state management.
- `runtimes/`: the bundled OAX6 runtime that games run on.
- `templates/`: the new-project templates.

## Technical Details

- **Framework**: [React 19](https://react.dev/)
- **Runtime**: [Electron 40](https://www.electronjs.org/)
- **Build Tool**: [electron-vite](https://electron-vite.org/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Styling**: Custom CSS with a VS Code-inspired dark theme.

## Type Safety

Maintain strict adherence to TypeScript interfaces defined in `src/renderer/types/` for all project data to ensure consistency across the application.
