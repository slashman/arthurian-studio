import React, { useEffect, useRef, useState } from 'react';
import { getBlock, getTilesetColumns, TileSelection } from '../tileSelection';

interface TilesetPickerProps {
    /** The map's special tilesets (terrain, items): the only ones the game draws in tile layers. */
    tilesets: any[];
    tilesetPaths: Record<string, string>;
    selection: TileSelection | null;
    /** Called with null when the last selected tile is removed. */
    onSelect: (selection: TileSelection | null) => void;
}

const TilesetPicker: React.FC<TilesetPickerProps> = ({ tilesets, tilesetPaths, selection, onSelect }) => {
    const [selectedTilesetIndex, setSelectedTilesetIndex] = useState(0);
    // The tile where the drag began, and the tiles it adds to (or removes from) with Ctrl
    const drag = useRef<{ start: number, base: number[], isRemoving: boolean } | null>(null);

    useEffect(() => {
        const endDrag = () => { drag.current = null; };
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

    const selectedIds = selection?.tilesetName === currentTileset.name ? selection.tileIds : [];

    /** Selects the block between the start of the drag and a tile at the opposite corner. */
    const dragTo = (tileId: number) => {
        if (!drag.current) return;
        const { start, base, isRemoving } = drag.current;
        const block = getBlock([start, tileId], columns);
        const ids = new Set(base);
        for (let r = block.top; r < block.top + block.rows; r++) {
            for (let c = block.left; c < block.left + block.cols; c++) {
                if (isRemoving) ids.delete(r * columns + c);
                else ids.add(r * columns + c);
            }
        }
        onSelect(ids.size > 0 ? { tilesetName: currentTileset.name, tileIds: [...ids].sort((a, b) => a - b) } : null);
    };

    const handleMouseDown = (e: React.MouseEvent, tileId: number) => {
        if (e.button !== 0) return;
        e.preventDefault(); // Don't start a text selection
        const isMulti = e.ctrlKey || e.metaKey;
        drag.current = { start: tileId, base: isMulti ? selectedIds : [], isRemoving: isMulti && selectedIds.includes(tileId) };
        dragTo(tileId);
    };

    // A full block is outlined as one, else each tile is
    const getOutlines = () => {
        if (selectedIds.length === 0) return [];
        const block = getBlock(selectedIds, columns);
        if (block.cols * block.rows === selectedIds.length) return [block];
        return selectedIds.map(id => getBlock([id], columns));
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
                                onMouseDown={e => handleMouseDown(e, tileId)}
                                onMouseEnter={() => dragTo(tileId)}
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
                    {getOutlines().map(({ left, top, cols, rows }) => (
                        // The tiles are 1px apart
                        <div key={`selected-${left},${top}`} style={{
                            position: 'absolute',
                            left: left * (currentTileset.tilewidth + 1),
                            top: top * (currentTileset.tileheight + 1),
                            width: cols * (currentTileset.tilewidth + 1) - 1,
                            height: rows * (currentTileset.tileheight + 1) - 1,
                            outline: '2px solid #007acc',
                            pointerEvents: 'none'
                        }} />
                    ))}
                </div>
            </div>
            
            {/* Selection Preview */}
            <div style={{ padding: '10px', borderTop: '1px solid #333', background: '#252526' }}>
                <div style={{ fontSize: '0.75rem', color: '#888', marginBottom: '5px' }}>Selected Tiles (drag or Ctrl+click for several)</div>
                {selection ? (() => {
                    const activeTs = tilesets.find(t => t.name === selection.tilesetName);
                    if (!activeTs) return <div style={{ fontSize: '0.8rem', color: '#555' }}>None</div>;

                    const activeCols = getTilesetColumns(activeTs);
                    const { tileIds } = selection;
                    const block = getBlock(tileIds, activeCols);
                    const isFullBlock = block.cols * block.rows === tileIds.length;

                    return (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            {/* Tiles that don't make a full block are listed one after the other */}
                            <div style={{ maxWidth: '160px', maxHeight: '80px', overflow: 'auto', border: '1px solid #444' }}>
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: `repeat(${isFullBlock ? block.cols : Math.min(tileIds.length, 6)}, ${activeTs.tilewidth}px)`
                                }}>
                                    {tileIds.map(id => (
                                        <div key={id} style={{
                                            width: activeTs.tilewidth,
                                            height: activeTs.tileheight,
                                            backgroundImage: `url("${tilesetPaths[selection.tilesetName]}")`,
                                            backgroundPosition: `-${(id % activeCols) * activeTs.tilewidth}px -${Math.floor(id / activeCols) * activeTs.tileheight}px`,
                                            backgroundRepeat: 'no-repeat',
                                            imageRendering: 'pixelated'
                                        }} />
                                    ))}
                                </div>
                            </div>
                            <div style={{ fontSize: '0.8rem' }}>
                                <div style={{ fontWeight: 'bold' }}>{selection.tilesetName}</div>
                                <div style={{ color: '#aaa' }}>
                                    {tileIds.length === 1 ? `ID: ${tileIds[0]}` : `${tileIds.length} tiles${isFullBlock ? ` (${block.cols}x${block.rows})` : ''}`}
                                </div>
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
