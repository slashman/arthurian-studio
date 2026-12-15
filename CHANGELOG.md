# Changelog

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
