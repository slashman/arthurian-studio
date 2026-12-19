/**
 * The layers that tell the runtime which cells of a floor block movement and which block sight.
 * It only looks at whether a cell has a tile, not at which one.
 */
export type MaskLayerName = 'SolidTiles' | 'OpaqueTiles';

/** What the special stamp places: a combination of both mask layers, or the player's starting position. */
export interface Metatile {
  name: string;
  description?: string;
  isSolid: boolean;
  isOpaque: boolean;
  /** Sets the starting position in the project's scenario, and nothing in the map. */
  isPlayerStart?: boolean;
}

export const METATILES: Metatile[] = [
  { name: 'Wall', description: 'Blocks movement and sight', isSolid: true, isOpaque: true },
  { name: 'Window', description: 'Blocks movement, but not sight', isSolid: true, isOpaque: false },
  { name: 'Air', description: 'Blocks nothing', isSolid: false, isOpaque: false },
  { name: 'Player Starting Position', isSolid: false, isOpaque: false, isPlayerStart: true }
];

/** Which mask layer a layer is, on any floor, or null if it's none. */
export const getMaskLayerName = (layerName: string): MaskLayerName | null => {
  const match = (layerName || '').match(/^(?:\d+ - )?(SolidTiles|OpaqueTiles)$/);
  return match ? match[1] as MaskLayerName : null;
};

// Arranged so that both can be told apart when they're in the same cell
const MARKERS = {
  SolidTiles: { letter: 'S', letterX: 0.28, fill: 'rgba(255, 80, 0, 0.25)', stroke: '#ff5000', inset: 0 },
  OpaqueTiles: { letter: 'O', letterX: 0.72, fill: 'rgba(0, 160, 255, 0.25)', stroke: '#00a0ff', inset: 1 }
};

/** Draws the marker that stands for a tile of a mask layer, into a new canvas. */
export const createMaskMarker = (name: MaskLayerName, width: number, height: number, scale: number) => {
  const { letter, letterX, fill, stroke, inset } = MARKERS[name];
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  const offset = inset * scale + 0.5;
  ctx.strokeRect(offset, offset, canvas.width - offset * 2, canvas.height - offset * 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.max(6, height * 0.5) * scale}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, canvas.width * letterX, canvas.height / 2);
  return canvas;
};
