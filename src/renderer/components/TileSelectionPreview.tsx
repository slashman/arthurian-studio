import React from 'react'
import { getTilesetColumns, TileSelection } from '../tileSelection'

interface TileSelectionPreviewProps {
  selection: TileSelection;
  /** All of the map's tilesets, as a selection made in the map can have tiles from any. */
  tilesets: any[];
  tilesetPaths: Record<string, string>;
}

const STYLES = {
  container: { display: 'flex', alignItems: 'center', gap: '10px' } as React.CSSProperties,
  tiles: { maxWidth: '160px', maxHeight: '80px', overflow: 'auto', border: '1px solid #444' } as React.CSSProperties,
  info: { fontSize: '0.8rem' } as React.CSSProperties,
  source: { fontWeight: 'bold' } as React.CSSProperties,
  size: { color: '#aaa' } as React.CSSProperties
};

const TileSelectionPreview: React.FC<TileSelectionPreviewProps> = ({ selection, tilesets, tilesetPaths }) => {
  const { source, cols, rows, tiles } = selection;
  const isFullBlock = cols * rows === tiles.length;
  // Scattered tiles of the palette are listed one after the other, as they can be far apart
  const keepPositions = isFullBlock || source === 'map';

  return (
    <div style={STYLES.container}>
      <div style={STYLES.tiles}>
        <div style={{ display: 'grid', width: 'fit-content', gridTemplateColumns: `repeat(${keepPositions ? cols : Math.min(tiles.length, 6)}, max-content)` }}>
          {tiles.map(({ x, y, tilesetName, tileId }) => {
            const tileset = tilesets.find(ts => ts.name === tilesetName);
            if (!tileset) return null;
            const columns = getTilesetColumns(tileset);
            return (
              <div key={`${x},${y}`} style={{
                gridColumn: keepPositions ? x + 1 : undefined,
                gridRow: keepPositions ? y + 1 : undefined,
                width: tileset.tilewidth,
                height: tileset.tileheight,
                backgroundImage: `url("${tilesetPaths[tilesetName]}")`,
                backgroundPosition: `-${(tileId % columns) * tileset.tilewidth}px -${Math.floor(tileId / columns) * tileset.tileheight}px`,
                backgroundRepeat: 'no-repeat',
                imageRendering: 'pixelated'
              }} />
            );
          })}
        </div>
      </div>
      <div style={STYLES.info}>
        <div style={STYLES.source}>{source === 'map' ? 'From the map' : tiles[0].tilesetName}</div>
        <div style={STYLES.size}>
          {tiles.length === 1 ? `ID: ${tiles[0].tileId}` : `${tiles.length} tiles${keepPositions ? ` (${cols}x${rows})` : ''}`}
        </div>
      </div>
    </div>
  );
};

// A selection can have thousands of tiles, and the palette renders on every painted cell
export default React.memo(TileSelectionPreview, (prev, next) =>
  prev.selection === next.selection && prev.tilesetPaths === next.tilesetPaths);
