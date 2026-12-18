import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { Scenario, ScenarioMap } from '../types/ScenarioEntityTypes'
import MapChunkSidebar from './MapChunkSidebar'

const STYLES = {
  container: { padding: 0, overflow: 'hidden', display: 'flex' } as React.CSSProperties,
  content: { flexGrow: 1, minWidth: 0, padding: '20px', display: 'flex', flexDirection: 'column' } as React.CSSProperties,
  grid: { flexGrow: 1, minHeight: 0, background: '#1a1a1a', borderRadius: '4px', padding: '20px', overflow: 'auto', border: '1px solid #333' } as React.CSSProperties,
  sidebar: { width: '300px', flexShrink: 0, background: '#252526', borderLeft: '1px solid #333', display: 'flex', flexDirection: 'column' } as React.CSSProperties,
  sidebarHint: { padding: '15px', color: '#888', fontSize: '0.85rem' } as React.CSSProperties,
  tag: { maxWidth: '100%', boxSizing: 'border-box', padding: '2px 8px', marginBottom: '6px', borderRadius: '10px', background: '#094771', color: '#fff', fontWeight: 'bold', fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as React.CSSProperties
};

interface EditWorldProps {
  scenario: Scenario;
  onUpdateScenario: (updated: Scenario) => void;
  onOpenMapEditor: (filename: string) => void;
}

const EditWorld: React.FC<EditWorldProps> = ({
  scenario,
  onUpdateScenario,
  onOpenMapEditor
}) => {
  const [selectedPos, setSelectedPos] = useState<{x: number, y: number} | null>(null);
  const [dragFrom, setDragFrom] = useState<{x: number, y: number} | null>(null);
  const [dropTarget, setDropTarget] = useState<{x: number, y: number} | null>(null);

  if (!scenario) return null;

  const { chunksWidth, chunksHeight } = scenario.config;

  const getChunkAt = (x: number, y: number) => {
    return scenario.maps.find(m => m.x === x && m.y === y);
  };

  const updateMaps = (maps: ScenarioMap[]) => onUpdateScenario({ ...scenario, maps });

  const handleChangeChunk = (updated: ScenarioMap) => {
    updateMaps(scenario.maps.map(m => m.x === updated.x && m.y === updated.y ? updated : m));
  };

  const handleDeleteChunk = (x: number, y: number) => {
    updateMaps(scenario.maps.filter(m => !(m.x === x && m.y === y)));
  };

  const endDrag = () => {
    setDragFrom(null);
    setDropTarget(null);
  };

  /** Moves the dragged chunk to the given cell; a chunk already there swaps places with it. */
  const handleDrop = (x: number, y: number) => {
    if (dragFrom && !(dragFrom.x === x && dragFrom.y === y)) {
      updateMaps(scenario.maps.map(m => {
        if (m.x === dragFrom.x && m.y === dragFrom.y) return { ...m, x, y };
        if (m.x === x && m.y === y) return { ...m, x: dragFrom.x, y: dragFrom.y };
        return m;
      }));
      setSelectedPos({ x, y });
    }
    endDrag();
  };

  const selectedChunk = selectedPos && getChunkAt(selectedPos.x, selectedPos.y) || null;

  return (
    <div className="main-area" style={STYLES.container}>
      <div style={STYLES.content}>
        <h2>Map Chunks</h2>
        <p style={{ color: '#888', marginBottom: '20px' }}>Manage the layout of your world by placing map files on the global grid. Click a cell to edit its chunk or add a new one. Drag a chunk to move it; dropping it on another chunk swaps them.</p>

        <div style={STYLES.grid}>
            <div style={{ 
                display: 'grid', 
                gridTemplateColumns: `repeat(${chunksWidth}, 150px)`,
                gridTemplateRows: `repeat(${chunksHeight}, 120px)`,
                gap: '10px'
            }}>
                {Array.from({ length: chunksHeight }).map((_, y) => (
                    Array.from({ length: chunksWidth }).map((_, x) => {
                        const chunk = getChunkAt(x, y);
                        const isDragged = dragFrom?.x === x && dragFrom?.y === y;
                        const isDropTarget = !isDragged && dropTarget?.x === x && dropTarget?.y === y;
                        const isSelected = selectedPos?.x === x && selectedPos?.y === y;
                        return (
                            <div 
                                key={`${x}-${y}`}
                                onClick={() => setSelectedPos({ x, y })}
                                draggable={!!chunk}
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
                                    padding: '10px',
                                    cursor: 'pointer',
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
                                {chunk ? (
                                    <>
                                        {chunk.name && <div style={STYLES.tag} title={chunk.name}>{chunk.name}</div>}
                                        <div style={{ fontSize: '0.7rem', color: '#888', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%' }}>{chunk.filename}</div>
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
      </div>

      <div style={STYLES.sidebar}>
        {selectedPos ? (
          <MapChunkSidebar
            key={`${selectedPos.x},${selectedPos.y},${selectedChunk ? 'edit' : 'add'}`}
            chunk={selectedChunk}
            x={selectedPos.x}
            y={selectedPos.y}
            onAdd={(chunk) => updateMaps([...scenario.maps, chunk])}
            onChange={handleChangeChunk}
            onDelete={() => handleDeleteChunk(selectedPos.x, selectedPos.y)}
            onOpenEditor={onOpenMapEditor}
          />
        ) : (
          <div style={STYLES.sidebarHint}>Select a cell to edit its chunk, or to add a new one.</div>
        )}
      </div>
    </div>
  )
}

export default EditWorld
