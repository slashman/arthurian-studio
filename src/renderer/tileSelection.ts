import { getTilesetForGid } from './drawMap'

/** A tile in a selection. Tilesets go by name, as their gids can differ between maps. */
export interface SelectedTile {
  /** Position within the selection. */
  x: number;
  y: number;
  tilesetName: string;
  tileId: number;
}

/** Tiles picked from the palette or from a map. */
export interface TileSelection {
  source: 'palette' | 'map';
  cols: number;
  rows: number;
  /** At least one. They may leave empty positions between them. */
  tiles: SelectedTile[];
}

/** A rectangle of cells in a map. */
export interface MapArea {
  x: number;
  y: number;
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

/** The smallest block of the tileset holding all the given tiles. */
export const getBlock = (tileIds: number[], columns: number) => {
  const cols = tileIds.map(id => id % columns);
  const rows = tileIds.map(id => Math.floor(id / columns));
  const left = Math.min(...cols);
  const top = Math.min(...rows);
  return { left, top, cols: Math.max(...cols) - left + 1, rows: Math.max(...rows) - top + 1 };
};

/** Selects tiles of a tileset, placed as they are in it. */
export const selectFromPalette = (tileset: any, tileIds: number[]): TileSelection | null => {
  if (tileIds.length === 0) return null;
  const columns = getTilesetColumns(tileset);
  const { left, top, cols, rows } = getBlock(tileIds, columns);
  const tiles = [...tileIds].sort((a, b) => a - b).map(tileId => ({
    x: tileId % columns - left,
    y: Math.floor(tileId / columns) - top,
    tilesetName: tileset.name,
    tileId
  }));
  return { source: 'palette', cols, rows, tiles };
};

/** Selects the tiles a layer has in an area. Its empty cells are left out. */
export const selectFromMap = (mapData: any, layer: any, area: MapArea): TileSelection | null => {
  const tiles: SelectedTile[] = [];
  for (let y = 0; y < area.rows; y++) {
    for (let x = 0; x < area.cols; x++) {
      const gid = layer.data[(area.y + y) * mapData.width + area.x + x];
      const tileset = gid ? getTilesetForGid(mapData.tilesets, gid) : null;
      if (tileset) tiles.push({ x, y, tilesetName: tileset.name, tileId: gid - tileset.firstgid });
    }
  }
  return tiles.length > 0 ? { source: 'map', cols: area.cols, rows: area.rows, tiles } : null;
};

/** The area between two opposite corners. */
export const getArea = (a: { col: number, row: number }, b: { col: number, row: number }): MapArea => ({
  x: Math.min(a.col, b.col),
  y: Math.min(a.row, b.row),
  cols: Math.abs(a.col - b.col) + 1,
  rows: Math.abs(a.row - b.row) + 1
});

export const pickRandom = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
