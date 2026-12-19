# Changelog

## 0.2.0 - Map editing

This release is mostly about building worlds: new map editor tools, and a Map Chunks page you can lay out directly. It uses the same OAX6 0.12.0 runtime.

### Upgrading from 0.1.0

- **Maps with more than one floor need saving again.** 0.1.0 named the layers of extra floors in a way the game didn't recognize, so it couldn't find those floors. Open each of those maps in the map editor, which repairs the names, and use **Save Map**.
- **Check projects that share a folder.** In 0.1.0, creating a project in a folder that already had one overwrote the first project's data and template maps. 0.2.0 prevents this, but can't recover what was overwritten.

### Map editor

- **Neighboring chunks** appear darkened around the one you are editing. Click one to edit it, or click an empty position to create a chunk there.
- **Multiple tiles**: drag over the tile palette to select a block, or use `Ctrl`+click to add and remove tiles. The stamp places them all together.
- **Draw tool**: places a random tile from the selection in each cell. The bucket fill does the same when several tiles are selected.
- **Select tool**: drag over the map to pick up its tiles, then stamp, draw or fill with them.
- **Special stamp tool**: marks walls, windows and open air, and sets the player's starting position.
- Maps are limited to the number of floors the runtime supports, currently 3.

### Map Chunks page

- **Map tools**: stamp, clone, fill and delete maps on the world grid, with undo, redo and zoom. Maps are picked from a palette of the project's map files.
- Drag a chunk to move it in the world.
- Chunks are edited in a sidebar instead of a popup, and their names are now optional tags.
- The chunk where the player starts is marked.

### Projects and templates

- World configuration is now a section of the **Project** page, and **World** in the main sidebar opens the Map Chunks page.
- The starting position is set in the map editor instead of by typing coordinates in the **Project** page.
- Each new project gets its own folder: the one you pick if it is empty, or a new subfolder with the project's name.
- New projects record the version of Studio that created them, and always start at version 0.1.0 themselves.
- The Law of Virtue demo has a larger world, with updated maps and a new starting position.

### Fixes

- Extra floors created in the map editor now work in the game.
- Creating or cloning a map no longer overwrites an existing map file.
- On Windows, images now load when the project is on a different drive from the one Studio was started from.

## 0.1.0 - First public release

The first public release of Arthurian Studio, an editor for games built on the OpenArthurianX6 (OAX6) 0.12.0 runtime.

### What's included

- **Project editor** for appearances and tilesets, creatures, NPCs (dialogs, schedules, triggers), items, interactable objects, cutscenes, assets and the scenario (starting position, time, party, scene, player character).
- **Map editor** for Tiled-format map chunks: tile layers, mob, item and object layers, floors, undo and redo, and a world grid for placing chunks.
- **Run and Build.** Run (`F5`) plays the game in a separate window. Build (`Ctrl+B`) packages a standalone application with your project's name, version and icon.
- **Project settings**: window title, display options (skybox, mode label, debug info), player character, project version, game icon and project folder.
- **Templates**:
  - **Law of Virtue (demo)**, a complete sample game.
  - **Empty**, a blank starting point.
- **Runtime errors are visible.** A crashing or misbehaving game shows its errors in an on-screen panel instead of failing silently, and a failed asset load is reported.
- **Credits ship with your game.** A project's `CREDITS.md` is copied next to every build.
- Start screen with the five most recent projects.

### Licensing

- Arthurian Studio is MIT licensed.
- The Law of Virtue template's assets are credited in `templates/lawOfVirtue/CREDITS.md`: Denzi's tilesets and the team's original art and audio under CC-BY-SA 3.0, and the runic font under the SIL Open Font License.

### Known limitations

- **Unsigned builds.** Windows SmartScreen and macOS Gatekeeper will warn about the installers.
- **Building games requires Node.js** installed on your machine (or `ARTHURIAN_NODE_PATH` pointing at it). Running games from Studio does not.
- **Instruments** play nine notes at most, using the number keys 1 to 9.
- **Game icons** must be a square PNG of 128x128 or 256x256 pixels.
- **Platforms**: Windows is the primary platform. The macOS build is an app folder and is less tested.
