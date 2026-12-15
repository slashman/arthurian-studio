# TODO
Allow navigating to neighborghood chunks

## 0.1.0 release
Run `npm run dist` (dist/ still holds the old 1.0.0 installer) and install the result on a clean machine, with and without Node.js.
Check from that install: new project from each template and start a new game (player character), Run (F5), Build (Ctrl+B) with the default icon, a custom icon and a bad icon (should stop the build), CREDITS.md next to the built game, the object placeholder in the map editor, the Project page fields.
Create the v0.1.0 git tag and push (repo and tag), then publish the GitHub release with the installer and zip attached, using the CHANGELOG.md 0.1.0 section as the body.
Check the installer file name against the README's "Arthurian Studio Setup x.y.z.exe", and that the README's Releases link works once the release exists.
Optional: README screenshots; Game Icon / Project Version / Player Character in the Quickstart; confirm the macOS build on a Mac (README calls it less tested).

# Done
The tile palette only appears when a tile layer is selected, below the layers list in the map editor's side panel.
Only the special tilesets (terrain, items: the ones the runtime binds) are available for tile selection in the map editor (marked as special, with guidance, on the Tilesets page), and drawn from the assets with those keys (as the runtime does), not from the image paths embedded in the map file.
data files should be composed by merging (cascade): for ALL json data files, the runtime's file is the base and the project's data/ file overlays it by id/key (project wins). The editor shows inherited runtime entries as overridable.
  - Runtime scenario/ keeps only engine-generic data (UI assets, default config). The player character (avatar NPC) is defined per template.
  - Move the demo content into a `lawOfVirtue` template (rename oax6-standard), and add an `empty` template.