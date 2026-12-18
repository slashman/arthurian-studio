/** A block of adjacent tiles picked from a tileset. */
export interface TileSelection {
  tilesetName: string;
  /** The top left tile. */
  tileId: number;
  cols: number;
  rows: number;
}

export const getTilesetColumns = (tileset: any): number =>
  tileset.columns || Math.floor(tileset.imagewidth / tileset.tilewidth);

/**
 * Where the stamp covering a position starts, along one axis. Stamps in a stroke line up
 * with the first one, so dragging repeats the block instead of overlapping it with itself.
 */
export const snapToStroke = (pos: number, strokeStart: number, size: number) =>
  strokeStart + Math.floor((pos - strokeStart) / size) * size;
