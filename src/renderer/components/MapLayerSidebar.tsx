import React, { useState } from 'react'
import { Eye, EyeOff, Edit3, ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useConfirm } from '../ConfirmContext'
import { useMaxFloors } from '../hooks/useMaxFloors'

interface MapLayerSidebarProps {
    layers: any[];
    visibleLayers: Record<number, boolean>;
    activeLayerIdx: number;
    onToggleLayer: (idx: number) => void;
    onSelectLayer: (idx: number) => void;
    onAddFloor: () => void;
    onDeleteFloor: (floor: number) => void;
}

const MapLayerSidebar: React.FC<MapLayerSidebarProps> = ({ layers, visibleLayers, activeLayerIdx, onToggleLayer, onSelectLayer, onAddFloor, onDeleteFloor }) => {
    const confirm = useConfirm();
    const maxFloors = useMaxFloors();
    const [expandedFloors, setExpandedFloors] = useState<Record<number, boolean>>({ 1: true, 2: true });

    const getFloor = (name: string) => {
        const match = name.match(/^(\d+)\s/);
        return match ? parseInt(match[1], 10) : 1;
    };

    const toggleFloor = (floor: number) => {
        setExpandedFloors(prev => ({ ...prev, [floor]: !prev[floor] }));
    };

    const groups = layers.reduce((acc, layer, idx) => {
        const floor = getFloor(layer.name || "");
        if (!acc[floor]) acc[floor] = [];
        acc[floor].push({ layer, idx });
        return acc;
    }, {} as Record<number, { layer: any, idx: number }[]>);

    const sortedFloors = Object.keys(groups).map(Number).sort((a, b) => b - a);
    const canAddFloor = Math.max(1, ...sortedFloors) < maxFloors;

    return (
        <div style={{ width: '100%', flex: '1 1 auto', minHeight: 0, background: '#252526', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '10px', borderBottom: '1px solid #333', background: '#333', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 'bold', fontSize: '0.9rem' }}>Layers</span>
                <button
                    onClick={onAddFloor}
                    disabled={!canAddFloor}
                    title={canAddFloor ? 'Add Floor' : `Maps can have up to ${maxFloors} floors`}
                    style={{ opacity: canAddFloor ? 1 : 0.5, cursor: canAddFloor ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 8px', fontSize: '0.75rem' }}
                >
                    <Plus size={14} /> Add Floor
                </button>
            </div>
            <div style={{ flexGrow: 1, minHeight: 0, overflowY: 'auto', padding: '10px' }}>
                {sortedFloors.map((floor, floorPos) => (
                    <div key={floor} style={{ marginBottom: '10px' }}>
                        <div
                            onClick={() => toggleFloor(floor)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '8px',
                                background: '#333',
                                cursor: 'pointer',
                                fontSize: '0.8rem',
                                fontWeight: 'bold',
                                borderRadius: '4px',
                                marginBottom: '5px'
                            }}
                        >
                            {expandedFloors[floor] !== false ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            <span style={{ flexGrow: 1 }}>Floor {floor}</span>
                            {floorPos === 0 && sortedFloors.length > 1 && (
                                <button
                                    onClick={async (e) => {
                                        e.stopPropagation();
                                        if (await confirm(`Delete Floor ${floor} and all its layers? This cannot be undone after saving.`)) {
                                            onDeleteFloor(floor);
                                        }
                                    }}
                                    title="Delete this floor"
                                    style={{ background: 'transparent', border: 'none', color: '#ff4444', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px' }}
                                >
                                    <Trash2 size={14} />
                                </button>
                            )}
                        </div>
                        {expandedFloors[floor] !== false && (
                            <div>
                                {[...groups[floor]].reverse().map(({ layer, idx }) => {
                                    const isVisible = visibleLayers[idx];
                                    const isActive = activeLayerIdx === idx;
                                    return (
                                        <div 
                                            key={idx} 
                                            onClick={() => onSelectLayer(idx)}
                                            style={{ 
                                                display: 'flex', 
                                                alignItems: 'center', 
                                                gap: '10px', 
                                                padding: '8px', 
                                                marginBottom: '5px',
                                                background: isActive ? '#094771' : (isVisible ? '#37373d' : '#2d2d2d'),
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '0.85rem',
                                                opacity: isVisible ? 1 : 0.6,
                                                outline: isActive ? '1px solid #007acc' : 'none'
                                            }}
                                        >
                                            <div 
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onToggleLayer(idx);
                                                }}
                                                style={{ display: 'flex', alignItems: 'center' }}
                                            >
                                                {isVisible ? <Eye size={16} color="#4ec9b0" /> : <EyeOff size={16} color="#888" />}
                                            </div>
                                            
                                            <span style={{ flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {layer.name || `Layer ${idx}`}
                                            </span>
                                            
                                            {isActive && <Edit3 size={14} color="#fff" title="Active Layer" />}
                                            <span style={{ fontSize: '0.7rem', color: isActive ? '#ccc' : '#666' }}>{layer.type}</span>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default MapLayerSidebar
