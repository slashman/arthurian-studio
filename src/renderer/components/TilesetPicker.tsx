import React, { useEffect, useRef, useState } from 'react';
import { getTilesetColumns, TileSelection } from '../tileSelection';

interface TilesetPickerProps {
    /** The map's special tilesets (terrain, items): the only ones the game draws in tile layers. */
    tilesets: any[];
    tilesetPaths: Record<string, string>;
    selection: TileSelection | null;
    onSelect: (selection: TileSelection) => void;
}

const TilesetPicker: React.FC<TilesetPickerProps> = ({ tilesets, tilesetPaths, selection, onSelect }) => {
    const [selectedTilesetIndex, setSelectedTilesetIndex] = useState(0);
    const dragStart = useRef<number | null>(null); // Tile where the drag began

    useEffect(() => {
        const endDrag = () => { dragStart.current = null; };
        window.addEventListener('mouseup', endDrag);
        return () => window.removeEventListener('mouseup', endDrag);
    }, []);

    const currentTileset = tilesets[selectedTilesetIndex] || tilesets[0];
    if (!currentTileset) {
        return (
            <div style={{ padding: '15px', fontSize: '0.8rem', color: '#888' }}>
                This map has no "terrain" or "items" tileset, so there are no tiles to paint with.
            </div>
        );
    }

    const tilesetPath = tilesetPaths[currentTileset.name];
    
    // Calculate tile count
    const columns = getTilesetColumns(currentTileset);
    const rows = Math.floor(currentTileset.imageheight / currentTileset.tileheight);
    const totalTiles = columns * rows;

    const tiles = Array.from({ length: totalTiles }, (_, i) => i);

    /** Selects the block between two opposite corners. */
    const selectBlock = (from: number, to: number) => {
        const left = Math.min(from % columns, to % columns);
        const right = Math.max(from % columns, to % columns);
        const top = Math.min(Math.floor(from / columns), Math.floor(to / columns));
        const bottom = Math.max(Math.floor(from / columns), Math.floor(to / columns));
        onSelect({ tilesetName: currentTileset.name, tileId: top * columns + left, cols: right - left + 1, rows: bottom - top + 1 });
    };

    return (
        <div style={{ width: '100%', background: '#252526', display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0, overflow: 'hidden' }}>
            {/* Tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid #333', overflowX: 'auto', background: '#1e1e1e' }}>
                {tilesets.map(ts => (
                    <div 
                        key={ts.name}
                        onClick={() => setSelectedTilesetIndex(tilesets.indexOf(ts))}
                        style={{
                            padding: '10px 15px',
                            cursor: 'pointer',
                            fontSize: '0.8rem',
                            borderBottom: currentTileset === ts ? '2px solid #007acc' : '2px solid transparent',
                            background: currentTileset === ts ? '#252526' : 'transparent',
                            whiteSpace: 'nowrap'
                        }}
                    >
                        {ts.name}
                    </div>
                ))}
            </div>

            {/* Tileset Grid */}
            <div style={{ flexGrow: 1, overflow: 'auto', padding: '10px', background: '#000' }}>
                <div style={{
                    position: 'relative',
                    display: 'grid',
                    gridTemplateColumns: `repeat(${columns}, ${currentTileset.tilewidth}px)`,
                    gap: '1px',
                    width: 'fit-content',
                    margin: '0 auto'
                }}>
                    {tiles.map(tileId => {
                        const tx = (tileId % columns) * currentTileset.tilewidth;
                        const ty = Math.floor(tileId / columns) * currentTileset.tileheight;

                        return (
                            <div 
                                key={tileId}
                                onMouseDown={e => {
                                    if (e.button !== 0) return;
                                    e.preventDefault(); // Don't start a text selection
                                    dragStart.current = tileId;
                                    selectBlock(tileId, tileId);
                                }}
                                onMouseEnter={() => {
                                    if (dragStart.current !== null) selectBlock(dragStart.current, tileId);
                                }}
                                style={{
                                    width: currentTileset.tilewidth,
                                    height: currentTileset.tileheight,
                                    backgroundImage: `url("${tilesetPath}")`,
                                    backgroundPosition: `-${tx}px -${ty}px`,
                                    backgroundRepeat: 'no-repeat',
                                    imageRendering: 'pixelated',
                                    cursor: 'pointer'
                                }}
                                title={`Tile ID: ${tileId}`}
                            />
                        );
                    })}
                    {selection?.tilesetName === currentTileset.name && (
                        // The tiles are 1px apart
                        <div style={{
                            position: 'absolute',
                            left: (selection.tileId % columns) * (currentTileset.tilewidth + 1),
                            top: Math.floor(selection.tileId / columns) * (currentTileset.tileheight + 1),
                            width: selection.cols * (currentTileset.tilewidth + 1) - 1,
                            height: selection.rows * (currentTileset.tileheight + 1) - 1,
                            outline: '2px solid #007acc',
                            pointerEvents: 'none'
                        }} />
                    )}
                </div>
            </div>
            
            {/* Selection Preview */}
            <div style={{ padding: '10px', borderTop: '1px solid #333', background: '#252526' }}>
                <div style={{ fontSize: '0.75rem', color: '#888', marginBottom: '5px' }}>Selected Tiles (drag to select several)</div>
                {selection ? (() => {
                    const activeTs = tilesets.find(t => t.name === selection.tilesetName);
                    if (!activeTs) return <div style={{ fontSize: '0.8rem', color: '#555' }}>None</div>;

                    const activeCols = getTilesetColumns(activeTs);
                    const ptx = (selection.tileId % activeCols) * activeTs.tilewidth;
                    const pty = Math.floor(selection.tileId / activeCols) * activeTs.tileheight;

                    return (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ maxWidth: '160px', maxHeight: '80px', overflow: 'auto', border: '1px solid #444' }}>
                            <div style={{
                                width: selection.cols * activeTs.tilewidth,
                                height: selection.rows * activeTs.tileheight,
                                backgroundImage: `url("${tilesetPaths[selection.tilesetName]}")`,
                                backgroundPosition: `-${ptx}px -${pty}px`,
                                backgroundRepeat: 'no-repeat',
                                imageRendering: 'pixelated'
                            }} />
                            </div>
                            <div style={{ fontSize: '0.8rem' }}>
                                <div style={{ fontWeight: 'bold' }}>{selection.tilesetName}</div>
                                <div style={{ color: '#aaa' }}>ID: {selection.tileId}{selection.cols * selection.rows > 1 && ` (${selection.cols}x${selection.rows} tiles)`}</div>
                            </div>
                        </div>
                    );
                })() : (
                    <div style={{ fontSize: '0.8rem', color: '#555' }}>None</div>
                )}
            </div>
        </div>
    );
};

export default TilesetPicker;
