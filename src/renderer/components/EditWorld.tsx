import React, { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Scenario, ScenarioMap } from '../types/ScenarioEntityTypes'
import EditMapChunkModal from './EditMapChunkModal'
import { useConfirm } from '../ConfirmContext'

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
  const confirm = useConfirm();
  const [hoveredPos, setHoveredPos] = useState<{x: number, y: number} | null>(null);
  const [editingPos, setEditingPos] = useState<{x: number, y: number} | null>(null);
  const [dragFrom, setDragFrom] = useState<{x: number, y: number} | null>(null);
  const [dropTarget, setDropTarget] = useState<{x: number, y: number} | null>(null);

  if (!scenario) return null;

  const { chunksWidth, chunksHeight } = scenario.config;

  const getChunkAt = (x: number, y: number) => {
    return scenario.maps.find(m => m.x === x && m.y === y);
  };

  const handleGridClick = (x: number, y: number) => {
    setEditingPos({ x, y });
  };

  const handleConfirmChunk = (updatedChunk: ScenarioMap) => {
    if (!editingPos) return;

    const newMaps = scenario.maps.filter(m => !(m.x === editingPos.x && m.y === editingPos.y));
    newMaps.push(updatedChunk);

    onUpdateScenario({ ...scenario, maps: newMaps });
    setEditingPos(null);
  };

  const handleDeleteChunk = async (chunk: ScenarioMap) => {
    if (await confirm(`Are you sure you want to remove chunk at ${chunk.x},${chunk.y} from the world? This won't delete the related map file.`)) {
      onUpdateScenario({ ...scenario, maps: scenario.maps.filter(m => !(m.x === chunk.x && m.y === chunk.y)) });
    }
  };

  const endDrag = () => {
    setDragFrom(null);
    setDropTarget(null);
  };

  /** Moves the dragged chunk to the given cell; a chunk already there swaps places with it. */
  const handleDrop = (x: number, y: number) => {
    if (dragFrom && !(dragFrom.x === x && dragFrom.y === y)) {
      const newMaps = scenario.maps.map(m => {
        if (m.x === dragFrom.x && m.y === dragFrom.y) return { ...m, x, y };
        if (m.x === x && m.y === y) return { ...m, x: dragFrom.x, y: dragFrom.y };
        return m;
      });
      onUpdateScenario({ ...scenario, maps: newMaps });
    }
    endDrag();
  };

  return (
    <div className="main-area">
      <h2>Map Chunks</h2>
      <p style={{ color: '#888', marginBottom: '20px' }}>Manage the layout of your world by placing map files on the global grid. Drag a chunk to move it; dropping it on another chunk swaps them.</p>

      <div style={{ background: '#1a1a1a', borderRadius: '4px', padding: '20px', overflow: 'auto', border: '1px solid #333', height: 'calc(100vh - 180px)' }}>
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
                      const isHovered = hoveredPos?.x === x && hoveredPos?.y === y;
                      return (
                          <div 
                              key={`${x}-${y}`}
                              onClick={() => handleGridClick(x, y)}
                              onMouseEnter={() => setHoveredPos({ x, y })}
                              onMouseLeave={() => setHoveredPos(null)}
                              draggable={!!chunk}
                              onDragStart={(e) => {
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', chunk?.name || '');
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
                                  border: `1px solid ${isDropTarget ? '#007acc' : '#444'}`,
                                  background: isDropTarget ? '#094771' : chunk ? '#2d2d2d' : '#111',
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
                              {chunk && isHovered && !dragFrom && (
                                  <button
                                      type="button"
                                      title="Delete chunk"
                                      onClick={(e) => {
                                          e.stopPropagation(); // Don't open the edit popup
                                          handleDeleteChunk(chunk);
                                      }}
                                      style={{ position: 'absolute', top: '4px', right: '4px', margin: 0, padding: '4px', display: 'flex', background: '#ff4444', border: 'none', borderRadius: '4px', color: '#fff', cursor: 'pointer' }}
                                  >
                                      <Trash2 size={14} />
                                  </button>
                              )}
                              {chunk ? (
                                  <>
                                      <div style={{ fontWeight: 'bold', fontSize: '0.8rem', color: '#fff', marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%' }}>{chunk.name}</div>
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

      {editingPos && (
        <EditMapChunkModal 
          chunk={getChunkAt(editingPos.x, editingPos.y) || null}
          x={editingPos.x}
          y={editingPos.y}
          onCancel={() => setEditingPos(null)}
          onConfirm={handleConfirmChunk}
          onOpenEditor={onOpenMapEditor}
        />
      )}
    </div>
  )
}

export default EditWorld
