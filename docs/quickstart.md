# How to Create a Game Using OpenArthurianX6 (OAX6)

OpenArthurianX6 (OAX6) follows a structured approach where you define the world, its inhabitants, and the rules of interaction before setting the game in motion.

Arthurian Studio is the primary tool for managing these definitions. Each module in the sidebar represents a core component of your game's data.

## Workflow Approaches

### A. Use the OAX6 Foundations Pack
Focus on **NPCs**, **Project** settings, and the **World**. Repurpose existing **Creatures** and **Items** to tell a new story using the built-in assets.

### B. Extending the OAX6 Foundations Pack
Define your own **Creatures**, **Items**, and **Interactables** to create a completely unique universe before building the world grid and project settings.

### C. Create a Universe Pack
Start with **Tilesets** and **Appearances** to create a completely unique universe before building Creatures. Items and Interactables.

---

## 1. World
Manage the layout of your world by placing map files on the global grid. Its tile, chunk and grid sizes are set in **Project**, under **World Configuration**.
- **Grid Cell**: With the Select tool, click a cell to select it. The right sidebar lets you edit its chunk, or add a new one if the cell is empty. Drag a chunk to another cell to move it; dropping it on another chunk swaps them.
- **Map Palette**: The project's map files, in the lower part of the sidebar. Pick the one to place with the tools below.
- **Stamp Map**: Click a cell to place the selected map in it. Cells stamped with the same map share its file, so editing it changes them all.
- **Clone Map**: Click a cell to place a new copy of the selected map file in it, which can be edited on its own.
- **Fill Stamp**: Click a cell to place the selected map in it and in all connected cells with the same content (not diagonally).
- **Delete**: Click a chunk to remove it from the world. Its map file is kept.
- **Tag**: An optional label to help you recognize the chunk. Set it in the sidebar.
- **Filename**: The Tiled JSON map file associated with this chunk. Use **Open in Map Editor** in the sidebar to edit the map. The map editor shows the neighboring chunks, darkened, around the one you are editing; click one to edit it, or click an empty position to create a chunk there. Drag over the tile palette to select a block of tiles, or use Ctrl+click to add or remove tiles. You can also select tiles from the map: drag over them with the select tool, which takes those in the current layer. With several tiles selected, the stamp tool places them all together, while the draw and bucket fill tools place a random one in each cell. The special stamp tool marks the cells of the current floor as **Wall** (blocks movement and sight), **Window** (blocks only movement) or **Air** (blocks nothing), by setting its SolidTiles (S) and OpaqueTiles (O) layers. It also places the **Player Starting Position** (P): there's one in the whole project, always on floor 1, and it's saved with the project's **Save** button instead of **Save Map**. Its chunk is marked with a P in the grid. Chunks using the same map file all change when you edit it.
- **Coordinates**: The [X, Y] position on the world grid.

---

## 2. Tilesets
Manage the graphical assets (spritesheets) used in your project.
- **Select Asset**: Browse PNG files located in your project's `res/` directory.
- **Tileset ID**: Unique identifier used to reference this asset.
- **Tile Size Override**: Optionally define specific pixel dimensions for this tileset if it differs from the global world configuration.

---

## 3. Appearances
Appearances map specific regions of a **Tileset** to entity IDs.
- **Creature Appearances**: Group directional frames (Up, Down, Left, Right) for animated characters.
- **Item Appearances**: Define a single frame index for static objects or items.

---

## 3. Creatures
These are the templates for all living things in the world.
- **ID & Name**: Unique identifier and display name.
- **Appearance**: Links to a specific **Creature Appearance**.
- **Stats**: HP, Damage, Defense, and Speed (Speed determines combat turn order).
- **Alignment**: 'Player', 'Enemy', or 'Neutral'.
- **Corpse**: The Item ID dropped when this creature dies.
- **Portrait**: Appearance ID used for dialogue windows.
- **Default Intent**: 'Wait Command', 'Seek Player', or 'Follow Schedule'.

---

## 4. NPCs
Unique instances of characters in the world. NPCs are built upon **Creature** templates but have specific behaviors.

### Basic Data
- **Creature Type**: The base template (e.g., 'avatar', 'guard').
- **Name & Alignment**: Override the base template values if necessary.

### Conversations (Dialogs)
Defined as a tree of fragments tied to keywords.
- **Keyword**: The trigger word (e.g., "job", "king", "health").
- **Dialog Pieces**: Can be text strings or special events:
    - `event`: Describes an action (e.g., "*The guard sighs*").
    - `endConversation`: Closes the dialogue UI.
    - `joinParty`: Recruits the NPC.
    - `setFlag`: Modifies a global game state flag.
- **Variants**: Conditional responses based on game flags.
- **Unknown**: The fallback response when no keyword matches.

### Schedule
Define where the NPC goes and what they do at specific times of the day (measured in minutes).

### Triggers
Logic that executes when certain conditions are met (e.g., `playerDistance`).

---

## 5. Items
Objects that can be placed in the world, picked up, or used.
- **Subtypes**: Items can be configured as specific types like `lightSource`, `container`, or `linkedDoor`.
- **Stats**: Damage, Range, and Weight.
- **Throwable**: Configure if the item can be thrown and its flight animation ('rotate' or 'straight').

---

## 6. Interactables
Fixed map objects that players can interact with but typically cannot pick up (e.g., signs, switches, static decorations with descriptions).

---

## 7. Cutscenes
Dialogue-based story sequences that can be triggered at game start or through NPC interactions. They consist of a series of text lines displayed sequentially.

---

## 8. Project
Defines the entry point of your game and its basic settings.
- **Window Title**: The title of the game window.
- **Display Options**: Toggle **Show skybox**, **Show mode label**, and **Show debug info** in the running game.
- **Starting Minute**: The time of day when the game begins.
- **Starting Scene**: The cutscene played when the game starts.
- **Starting Position**: Where the player appears. It isn't on this page: place it in the map editor with the special stamp tool.
- **Initial Party**: Use the **NPC Picker** to select which characters start in the player's party.

### World Configuration
Defines the fundamental metrics of your game world.
- **Tile Size**: The base pixel dimensions for all tiles (e.g., 16x16).
- **Chunk Dimensions**: The size of each map chunk, measured in tiles (e.g., 64x64).
- **World Grid Size**: How many chunks make up the total world (e.g., 4x4 chunks).

### Project Information
Open it from **Project > Project Info** in the menu.
- **Project Name** and **Runtime**: The project's display name and the runtime it runs on.
- **Project Path**: The project's folder on disk, with an **Open in Explorer** button to browse it.
- **Metadata**: Read-only template, Studio, and Arthurian versions.

---

## Running and Building
- **Run** (F5): Launches the game in a separate window for quick testing.
- **Build** (Ctrl+B): Packages the game as a standalone application.
- **Recent Projects**: The start screen lists your five most recent projects.
