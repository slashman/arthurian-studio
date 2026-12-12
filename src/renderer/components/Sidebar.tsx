import React, { useState } from 'react'
import { Cat, Users, ChevronDown, ChevronRight, FileJson, Sword, Box, FileText, Globe, Settings, Layers, BookOpen, Play, Save } from 'lucide-react'


export type menuTabId = 'mobTypes' | 'appearances' | 'items' | 'npcs' | 'objectTypes' | 'scenario' | 'cutscenes' | 'world-config' | 'world-maps' | 'tilesets' | 'quickstart' | 'map-editor' | 'project-info' | 'assets';

interface SidebarProps {
  activeTab: menuTabId;
  tilesets: { id: string }[];
  selectedTilesetIndex: number | null;
  onSelectTab: (tab: menuTabId) => void;
  onSelectTileset: (index: number) => void;
  onRun?: () => void;
  onBuild?: () => void;
  onSave?: () => void;
  saveLabel?: string;
  saveDisabled?: boolean;
  projectInfo?: { name: string; path: string };
}

const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  tilesets,
  selectedTilesetIndex,
  onSelectTab,
  onSelectTileset,
  onRun,
  onBuild,
  onSave,
  saveLabel = 'Save',
  saveDisabled = false,
  projectInfo
}) => {
  const [tilesetsExpanded, setTilesetsExpanded] = useState(true);

  return (
    <div className="sidebar" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="sidebar-header" style={{ padding: '15px' }}>
          <div style={{ fontWeight: 'bold', fontSize: '1rem', color: '#fff', marginBottom: '4px' }}>
              {projectInfo?.name || 'Arthurian Studio'}
          </div>
          {projectInfo && (
              <div style={{ fontSize: '0.7rem', color: '#858585', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {projectInfo.path}
              </div>
          )}
      </div>
      
      <div style={{ flexGrow: 1, overflowY: 'auto' }}>
          {/* Scenario Header */}
          <div 
            className={`sidebar-item ${activeTab === 'scenario' ? 'active' : ''}`}
            onClick={() => onSelectTab('scenario')}
          >
            <FileText size={16} /> Scenario
          </div>

          {/* Creatures Header */}
          <div 
            className={`sidebar-item ${activeTab === 'mobTypes' ? 'active' : ''}`}
            onClick={() => onSelectTab('mobTypes')}
          >
            <Cat size={16} /> Creatures
          </div>

          {/* NPCs Header */}
          <div 
            className={`sidebar-item ${activeTab === 'npcs' ? 'active' : ''}`}
            onClick={() => onSelectTab('npcs')}
          >
            <Users size={16} /> NPCs
          </div>

          {/* Items Header */}
          <div 
            className={`sidebar-item ${activeTab === 'items' ? 'active' : ''}`}
            onClick={() => onSelectTab('items')}
          >
            <Sword size={16} /> Items
          </div>

          {/* Interactables Header */}
          <div 
            className={`sidebar-item ${activeTab === 'objectTypes' ? 'active' : ''}`}
            onClick={() => onSelectTab('objectTypes')}
          >
            <Box size={16} /> Interactables
          </div>

          {/* World Header */}
          <div 
            className={`sidebar-item ${activeTab === 'world-config' ? 'active' : ''}`}
            onClick={() => onSelectTab('world-config')}
          >
            <Settings size={16} /> World
          </div>

          {/* Maps Header */}
          <div 
            className={`sidebar-item ${activeTab === 'world-maps' ? 'active' : ''}`}
            onClick={() => onSelectTab('world-maps')}
          >
            <Globe size={16} /> Maps
          </div>

          {/* Cutscenes Header */}
          <div 
            className={`sidebar-item ${activeTab === 'cutscenes' ? 'active' : ''}`}
            onClick={() => onSelectTab('cutscenes')}
          >
            <FileText size={16} /> Cutscenes
          </div>

          {/* Assets Header */}

          <div 
            className={`sidebar-item ${activeTab === 'assets' ? 'active' : ''}`}
            onClick={() => onSelectTab('assets')}
          >
            <BookOpen size={16} /> Assets
          </div>

          {/* Tilesets Header */}
          <div 
            className={`sidebar-item ${activeTab === 'tilesets' && selectedTilesetIndex === null ? 'active' : ''}`}
            onClick={() => {
                onSelectTab('tilesets');
                setTilesetsExpanded(!tilesetsExpanded);
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexGrow: 1 }}>
                <Layers size={16} />
                <span style={{ flexGrow: 1 }}>Tilesets</span>
                {tilesetsExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </div>
          </div>

          {/* Expanded Tilesets List */}
          {tilesetsExpanded && (
            <div style={{ marginLeft: '10px' }}>
                {tilesets.map((ts, idx) => (
                    <div 
                        key={idx}
                        className={`sidebar-item ${activeTab === 'appearances' && selectedTilesetIndex === idx ? 'active' : ''}`}
                        style={{ fontSize: '0.85rem', padding: '4px 15px' }}
                        onClick={(e) => {
                            e.stopPropagation();
                            onSelectTileset(idx);
                        }}
                    >
                        <FileJson size={14} /> {ts.id}
                    </div>
                ))}
            </div>
          )}
      </div>

      {/* Project Actions */}
      <div style={{ padding: '15px', borderTop: '1px solid #333', background: '#252526' }}>
          <div style={{ fontSize: '0.7rem', color: '#858585', marginBottom: '10px', fontWeight: 'bold', textTransform: 'uppercase' }}>
              Project Actions
          </div>
          <button
            onClick={onSave}
            disabled={saveDisabled}
            style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                padding: '7px',
                fontSize: '0.85rem',
                fontWeight: 'bold',
                backgroundColor: saveDisabled ? '#2d2d2d' : '#007acc',
                border: '1px solid #454545',
                color: saveDisabled ? '#666' : '#fff',
                borderRadius: '4px',
                marginBottom: '8px',
                cursor: saveDisabled ? 'default' : 'pointer'
            }}
            title={saveDisabled ? 'No pending changes' : 'Save all pending changes'}
          >
              <Save size={14} /> {saveLabel}
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={onRun}
                style={{ 
                    flexGrow: 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '5px',
                    padding: '6px',
                    fontSize: '0.8rem',
                    backgroundColor: '#2d2d2d',
                    border: '1px solid #454545',
                    color: '#ccc',
                    borderRadius: '4px'
                }}
                className="action-button"
                title="Run Project (F5)"
              >
                  <Play size={14} fill="#4ec9b0" color="#4ec9b0" /> Run
              </button>
              <button 
                onClick={onBuild}
                style={{ 
                    flexGrow: 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '5px',
                    padding: '6px',
                    fontSize: '0.8rem',
                    backgroundColor: '#2d2d2d',
                    border: '1px solid #454545',
                    color: '#ccc',
                    borderRadius: '4px'
                }}
                className="action-button"
                title="Build Project (Ctrl+B)"
              >
                  <Box size={14} color="#ce9178" /> Build
              </button>
          </div>
      </div>
    </div>
  )
}

export default Sidebar
