/** Tiles picked from a tileset. */
export interface TileSelection {
  tilesetName: string;
  /** In ascending order, with at least one. They don't have to be adjacent. */
  tileIds: number[];
}

export const getTilesetColumns = (tileset: any): number =>
  tileset.columns || Math.floor(tileset.imagewidth / tileset.tilewidth);

/**
 * Where the stamp covering a position starts, along one axis. Stamps in a stroke line up
 * with the first one, so dragging repeats the block instead of overlapping it with itself.
 */
export const snapToStroke = (pos: number, strokeStart: number, size: number) =>
  strokeStart + Math.floor((pos - strokeStart) / size) * size;

/** The smallest block of the tileset holding all the given tiles. */
export const getBlock = (tileIds: number[], columns: number) => {
  const cols = tileIds.map(id => id % columns);
  const rows = tileIds.map(id => Math.floor(id / columns));
  const left = Math.min(...cols);
  const top = Math.min(...rows);
  return { left, top, cols: Math.max(...cols) - left + 1, rows: Math.max(...rows) - top + 1 };
};

export const getRandomTile = (tileIds: number[]) => tileIds[Math.floor(Math.random() * tileIds.length)];
