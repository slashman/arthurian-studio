Assets management
Allow setting the title screen using assets (or just edit the asset by key I guess)
Save changes should not be individual to each page; should be a general action.
Allow navigating to neighborghood chunks

# Done
The tile palette only appears when a tile layer is selected, below the layers list in the map editor's side panel.
Only the special tilesets (terrain, items: the ones the runtime binds) are available for tile selection in the map editor (marked as special, with guidance, on the Tilesets page), and drawn from the assets with those keys (as the runtime does), not from the image paths embedded in the map file.
data files should be composed by merging (cascade): for ALL json data files, the runtime's file is the base and the project's data/ file overlays it by id/key (project wins). The editor shows inherited runtime entries as overridable.
  - Runtime scenario/ keeps only engine-generic data (UI assets, default config). The player character (avatar NPC) is defined per template.
  - Move the demo content into a `lawOfVirtue` template (rename oax6-standard), and add an `empty` template.