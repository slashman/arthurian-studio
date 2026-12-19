import React, { useEffect, useRef, useState } from 'react'
import { Copy, Eraser, MousePointer2, PaintBucket, Plus, Redo, Stamp, Undo } from 'lucide-react'
import { Scenario, ScenarioMap } from '../types/ScenarioEntityTypes'
import { useAlert } from '../AlertContext'
import { useConfirm } from '../ConfirmContext'
import { useMapFiles } from '../hooks/useMapFiles'
import MapChunkSidebar from './MapChunkSidebar'
import MapPalette from './MapPalette'
import PlayerStartMarker from './PlayerStartMarker'
import { MAP_TOOLBAR_STYLES } from './mapToolbarStyles'

type WorldTool = 'select' | 'stamp' | 'clone' | 'fill' | 'delete';

const TOOLS: { id: WorldTool, title: string, icon: React.ElementType }[] = [
  { id: 'select', title: 'Select Tool: click a cell to edit its chunk, drag a chunk to move it', icon: MousePointer2 },
  { id: 'stamp', title: 'Stamp Map: place the selected map in a cell', icon: Stamp },
  { id: 'clone', title: 'Clone Map: place a new copy of the selected map file in a cell', icon: Copy },
  { id: 'fill', title: 'Fill Stamp: place the selected map in all connected matching cells', icon: PaintBucket },
  { id: 'delete', title: 'Delete Tool: remove a chunk from the world', icon: Eraser }
];

const ZOOM_LEVELS = [0.5, 1, 1.5, 2];

const STYLES = {
  ...MAP_TOOLBAR_STYLES,
  container: { padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' } as React.CSSProperties,
  mainContent: { display: 'flex', flexGrow: 1, minHeight: 0 } as React.CSSProperties,
  grid: { flexGrow: 1, minWidth: 0, background: '#1a1a1a', padding: '20px', overflow: 'auto' } as React.CSSProperties,
  sidebar: { width: '300px', flexShrink: 0, background: '#252526', borderLeft: '1px solid #333', display: 'flex', flexDirection: 'column' } as React.CSSProperties,
  chunkSection: { flex: '0 1 auto', maxHeight: '60%', minHeight: 0, display: 'flex', flexDirection: 'column' } as React.CSSProperties,
  paletteSection: { flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', borderTop: '1px solid #333' } as React.CSSProperties,
  sidebarHint: { padding: '15px', color: '#888', fontSize: '0.85rem' } as React.CSSProperties,
  tag: { maxWidth: '100%', boxSizing: 'border-box', padding: '2px 8px', marginBottom: '6px', borderRadius: '10px', background: '#094771', color: '#fff', fontWeight: 'bold', fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as React.CSSProperties
};

interface EditWorldProps {
  scenario: Scenario;
  onUpdateScenario: (updated: Scenario) => void;
  onOpenMapEditor: (x: number, y: number) => void;
}

const EditWorld: React.FC<EditWorldProps> = ({
  scenario,
  onUpdateScenario,
  onOpenMapEditor
}) => {
  const showAlert = useAlert();
  const confirm = useConfirm();
  const { mapFiles, createMap, cloneMap } = useMapFiles();
  const [activeTool, setActiveTool] = useState<WorldTool>('select');
  const [activeMap, setActiveMap] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [undoStack, setUndoStack] = useState<ScenarioMap[][]>([]);
  const [redoStack, setRedoStack] = useState<ScenarioMap[][]>([]);
  const [selectedPos, setSelectedPos] = useState<{x: number, y: number} | null>(null);
  const [dragFrom, setDragFrom] = useState<{x: number, y: number} | null>(null);
  const [dropTarget, setDropTarget] = useState<{x: number, y: number} | null>(null);

  // Cloning and creating maps finish after a file write, so they must build on the props of
  // the latest render rather than the ones they started with.
  const latest = useRef({ scenario, onUpdateScenario });
  latest.current = { scenario, onUpdateScenario };
  const isCloning = useRef(false);
  // The edit the last undo step belongs to, so typing a tag makes one step and not one per key.
  const lastEditKey = useRef<string | null>(null);

  const setMaps = (maps: ScenarioMap[]) => {
    const { scenario, onUpdateScenario } = latest.current;
    onUpdateScenario({ ...scenario, maps });
  };

  /** Changes the chunks as an undoable step; consecutive changes with the same `editKey` share one. */
  const updateMaps = (change: (maps: ScenarioMap[]) => ScenarioMap[], editKey: string | null = null) => {
    const previous = latest.current.scenario.maps;
    if (editKey === null || editKey !== lastEditKey.current) setUndoStack(prev => [...prev, previous]);
    lastEditKey.current = editKey;
    setRedoStack([]);
    setMaps(change(previous));
  };

  const undo = () => {
    if (undoStack.length === 0) return;
    const current = latest.current.scenario.maps;
    setMaps(undoStack[undoStack.length - 1]);
    setUndoStack(undoStack.slice(0, -1));
    setRedoStack([...redoStack, current]);
    lastEditKey.current = null;
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const current = latest.current.scenario.maps;
    setMaps(redoStack[redoStack.length - 1]);
    setRedoStack(redoStack.slice(0, -1));
    setUndoStack([...undoStack, current]);
    lastEditKey.current = null;
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.target instanceof HTMLInputElement) return; // Text fields have their own undo
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (key === 'y' || key === 'z') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undoStack, redoStack]);

  if (!scenario) return null;

  const { chunksWidth, chunksHeight, chunkSize } = scenario.config;

  const getChunkAt = (x: number, y: number) => {
    return scenario.maps.find(m => m.x === x && m.y === y);
  };

  const selectCell = (x: number, y: number) => {
    setSelectedPos({ x, y });
    lastEditKey.current = null;
  };

  const handleChangeChunk = (updated: ScenarioMap) => {
    const isTagEdit = getChunkAt(updated.x, updated.y)?.filename === updated.filename;
    updateMaps(
      maps => maps.map(m => m.x === updated.x && m.y === updated.y ? updated : m),
      isTagEdit ? `tag:${updated.x},${updated.y}` : null
    );
  };

  const handleDeleteChunk = async (x: number, y: number) => {
    if (await confirm(`Are you sure you want to remove chunk at ${x},${y} from the world? This won't delete the related map file.`)) {
      updateMaps(maps => maps.filter(m => !(m.x === x && m.y === y)));
    }
  };

  /** Puts a map file in each of the given cells. Chunks already there keep their tags. */
  const placeMap = (cells: { x: number, y: number }[], filename: string) => {
    updateMaps(maps => cells.reduce((result, { x, y }) => (
      result.some(m => m.x === x && m.y === y)
        ? result.map(m => m.x === x && m.y === y ? { ...m, filename } : m)
        : [...result, { name: '', filename, x, y }]
    ), maps));
  };

  /** The cells connected to the given one (not diagonally) that hold the same map, or are also empty. */
  const getConnectedCells = (x: number, y: number) => {
    const target = getChunkAt(x, y)?.filename;
    const cells = [{ x, y }];
    const visited = new Set([`${x},${y}`]);
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const n = { x: c.x + dx, y: c.y + dy };
        if (n.x < 0 || n.x >= chunksWidth || n.y < 0 || n.y >= chunksHeight) return;
        if (visited.has(`${n.x},${n.y}`) || getChunkAt(n.x, n.y)?.filename !== target) return;
        visited.add(`${n.x},${n.y}`);
        cells.push(n);
      });
    }
    return cells;
  };

  const handleCloneInto = async (x: number, y: number, filename: string) => {
    if (isCloning.current) return;
    isCloning.current = true;
    try {
      placeMap([{ x, y }], await cloneMap(filename));
    } catch (e) {
      console.error('Error cloning map:', e);
      showAlert(`Error cloning map: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      isCloning.current = false;
    }
  };

  const handleCellClick = (x: number, y: number) => {
    selectCell(x, y);
    if (activeTool === 'select') return;
    if (activeTool === 'delete') {
      if (getChunkAt(x, y)) handleDeleteChunk(x, y);
      return;
    }
    if (!activeMap) {
      showAlert('Select a map in the Map Palette first.');
      return;
    }
    if (activeTool === 'clone') {
      handleCloneInto(x, y, activeMap);
    } else if (getChunkAt(x, y)?.filename !== activeMap) {
      placeMap(activeTool === 'fill' ? getConnectedCells(x, y) : [{ x, y }], activeMap);
    }
  };

  const handleSelectMap = (filename: string) => {
    setActiveMap(filename);
    if (activeTool === 'select' || activeTool === 'delete') setActiveTool('stamp');
  };

  const endDrag = () => {
    setDragFrom(null);
    setDropTarget(null);
  };

  /** Moves the dragged chunk to the given cell; a chunk already there swaps places with it. */
  const handleDrop = (x: number, y: number) => {
    if (dragFrom && !(dragFrom.x === x && dragFrom.y === y)) {
      updateMaps(maps => maps.map(m => {
        if (m.x === dragFrom.x && m.y === dragFrom.y) return { ...m, x, y };
        if (m.x === x && m.y === y) return { ...m, x: dragFrom.x, y: dragFrom.y };
        return m;
      }));
      selectCell(x, y);
    }
    endDrag();
  };

  const selectedChunk = selectedPos && getChunkAt(selectedPos.x, selectedPos.y) || null;

  const playerStart = scenario.startingState.position;

  return (
    <div className="main-area" style={STYLES.container}>
      <div style={STYLES.toolbar}>
        <div style={STYLES.toolbarLeft}>
          <div>
            <h2 style={STYLES.title}>Map Chunks</h2>
            <div style={STYLES.subtitle}>{chunksWidth}x{chunksHeight} chunks ({chunkSize}x{chunkSize} tiles)</div>
          </div>
          <div style={STYLES.historyControls}>
            <button onClick={undo} disabled={undoStack.length === 0} title="Undo (Ctrl+Z)" style={STYLES.historyButton(undoStack.length === 0)}>
              <Undo size={18} />
            </button>
            <button onClick={redo} disabled={redoStack.length === 0} title="Redo (Ctrl+Y)" style={STYLES.historyButton(redoStack.length === 0)}>
              <Redo size={18} />
            </button>
          </div>

          <div style={STYLES.toolToggle}>
            {TOOLS.map(({ id, title, icon: Icon }) => (
              <button key={id} onClick={() => setActiveTool(id)} title={title} style={STYLES.toolButton(activeTool === id)}>
                <Icon size={18} />
              </button>
            ))}
          </div>

          <div style={{ ...STYLES.toolToggle, marginLeft: '20px' }}>
            {ZOOM_LEVELS.map(z => (
              <button key={z} onClick={() => setZoom(z)} title={`Zoom ${z}x`} style={STYLES.zoomButton(zoom === z)}>
                {z}x
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={STYLES.mainContent}>
        <div style={STYLES.grid}>
            <div style={{ 
                display: 'grid', 
                gridTemplateColumns: `repeat(${chunksWidth}, ${150 * zoom}px)`,
                gridTemplateRows: `repeat(${chunksHeight}, ${120 * zoom}px)`,
                gap: `${10 * zoom}px`
            }}>
                {Array.from({ length: chunksHeight }).map((_, y) => (
                    Array.from({ length: chunksWidth }).map((_, x) => {
                        const chunk = getChunkAt(x, y);
                        const hasPlayerStart = !!playerStart && Math.floor(playerStart.x / chunkSize) === x && Math.floor(playerStart.y / chunkSize) === y;
                        const isDragged = dragFrom?.x === x && dragFrom?.y === y;
                        const isDropTarget = !isDragged && dropTarget?.x === x && dropTarget?.y === y;
                        const isSelected = selectedPos?.x === x && selectedPos?.y === y;
                        return (
                            <div 
                                key={`${x}-${y}`}
                                onClick={() => handleCellClick(x, y)}
                                draggable={!!chunk && activeTool === 'select'}
                                onDragStart={(e) => {
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', chunk?.filename || '');
                                    setDragFrom({ x, y });
                                }}
                                onDragOver={(e) => {
                                    if (!dragFrom) return;
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'move';
                                    if (dropTarget?.x !== x || dropTarget?.y !== y) setDropTarget({ x, y });
                                }}
                                onDragLeave={(e) => {
                                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                                        setDropTarget(prev => prev?.x === x && prev?.y === y ? null : prev);
                                    }
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    handleDrop(x, y);
                                }}
                                onDragEnd={endDrag}
                                style={{
                                    border: `1px solid ${isDropTarget || isSelected ? '#007acc' : '#444'}`,
                                    background: isDropTarget ? '#094771' : chunk ? '#2d2d2d' : '#111',
                                    boxShadow: isSelected ? '0 0 0 1px #007acc' : 'none',
                                    opacity: isDragged ? 0.4 : 1,
                                    borderRadius: '4px',
                                    padding: zoom < 1 ? '12px 4px 2px' : '10px',
                                    boxSizing: 'border-box',
                                    overflow: 'hidden',
                                    cursor: activeTool === 'select' ? 'pointer' : 'crosshair',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    textAlign: 'center',
                                    position: 'relative',
                                    transition: 'all 0.1s'
                                }}
                            >
                                <div style={{ position: 'absolute', top: '2px', left: '5px', fontSize: '0.6rem', color: '#666' }}>{x}, {y}</div>
                                {hasPlayerStart && (
                                    <PlayerStartMarker
                                        width={zoom < 1 ? 12 : 16}
                                        height={zoom < 1 ? 12 : 16}
                                        style={{ position: 'absolute', top: '3px', right: '3px' }}
                                        title="Player starting position"
                                    />
                                )}
                                {chunk ? (
                                    <>
                                        {chunk.name && <div style={{ ...STYLES.tag, flexShrink: 0, marginBottom: zoom < 1 ? '1px' : '6px' }} title={chunk.name}>{chunk.name}</div>}
                                        <div style={{ fontSize: '0.7rem', color: '#888', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }} title={chunk.filename}>{chunk.filename}</div>
                                    </>
                                ) : (
                                    <div style={{ color: '#333' }}><Plus size={20} /></div>
                                )}
                            </div>
                        );
                    })
                ))}
            </div>
        </div>

        <div style={STYLES.sidebar}>
          <div style={STYLES.chunkSection}>
            {selectedPos ? (
              <MapChunkSidebar
                key={`${selectedPos.x},${selectedPos.y},${selectedChunk ? 'edit' : 'add'}`}
                chunk={selectedChunk}
                x={selectedPos.x}
                y={selectedPos.y}
                mapFiles={mapFiles}
                onCreateMap={createMap}
                onAdd={(chunk) => updateMaps(maps => [...maps, chunk])}
                onChange={handleChangeChunk}
                onOpenEditor={() => onOpenMapEditor(selectedPos.x, selectedPos.y)}
              />
            ) : (
              <div style={STYLES.sidebarHint}>Select a cell to edit its chunk, or to add a new one.</div>
            )}
          </div>
          <div style={STYLES.paletteSection}>
            <MapPalette mapFiles={mapFiles} activeMap={activeMap} onSelectMap={handleSelectMap} />
          </div>
        </div>
      </div>
    </div>
  )
}

export default EditWorld
