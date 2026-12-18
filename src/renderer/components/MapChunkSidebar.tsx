import React, { useState } from 'react'
import { Map as MapIcon, FilePlus, Plus } from 'lucide-react'
import { ScenarioMap } from '../types/ScenarioEntityTypes'
import { useAlert } from '../AlertContext'
import CreateMapModal from './CreateMapModal'

interface MapChunkSidebarProps {
  /** The chunk in the selected cell, or null to fill in a new one for it. */
  chunk: ScenarioMap | null;
  x: number;
  y: number;
  /** Null until loaded. */
  mapFiles: string[] | null;
  onCreateMap: (filename: string, floors: number) => Promise<void>;
  onAdd: (chunk: ScenarioMap) => void;
  /** Called on every edit to an existing chunk; the project's Save button writes it to disk. */
  onChange: (updated: ScenarioMap) => void;
  onOpenEditor: (filename: string) => void;
}

const STYLES = {
  container: { flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto' } as React.CSSProperties,
  header: { padding: '10px', borderBottom: '1px solid #333', background: '#333', fontWeight: 'bold', fontSize: '0.9rem' } as React.CSSProperties,
  section: { padding: '15px 10px', borderBottom: '1px solid #333' } as React.CSSProperties,
  sectionTitle: { marginBottom: '8px', fontWeight: 'bold', fontSize: '0.8rem' } as React.CSSProperties,
  input: { width: '100%', boxSizing: 'border-box', padding: '6px', background: '#3c3c3c', border: '1px solid #555', color: '#fff' } as React.CSSProperties,
  row: { display: 'flex', gap: '5px', alignItems: 'center' } as React.CSSProperties,
  select: { flexGrow: 1, minWidth: 0, padding: '5px' } as React.CSSProperties,
  createBtn: { background: '#333', border: '1px solid #555', padding: '4px', borderRadius: '4px', display: 'flex', alignItems: 'center' } as React.CSSProperties,
  wideBtn: { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' } as React.CSSProperties,
  openEditorBtn: { marginTop: '10px' } as React.CSSProperties
};

/** Give this a `key` per cell, so what's typed for a new chunk doesn't carry over to another cell. */
const MapChunkSidebar: React.FC<MapChunkSidebarProps> = ({ chunk, x, y, mapFiles, onCreateMap, onAdd, onChange, onOpenEditor }) => {
  const showAlert = useAlert();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [draft, setDraft] = useState<ScenarioMap>({ name: '', filename: '', x, y });

  const current = chunk || draft;

  const update = (changes: Partial<ScenarioMap>) => {
    const updated = { ...current, ...changes };
    if (chunk) onChange(updated);
    else setDraft(updated);
  };

  const handleCreateNewMap = async (filename: string, floors: number) => {
    try {
      await onCreateMap(filename, floors);
      update({ filename });
      setShowCreateModal(false);
    } catch (e) {
      console.error('Error creating new map:', e);
      showAlert(`Error creating new map: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const isMissing = !!current.filename && !!mapFiles && !mapFiles.includes(current.filename);

  return (
    <div style={STYLES.container}>
      <div style={STYLES.header}>{chunk ? 'Map Chunk' : 'New Map Chunk'} at [{x}, {y}]</div>

      <div style={STYLES.section}>
        <div style={STYLES.sectionTitle}>Tag</div>
        <input
          style={STYLES.input}
          placeholder="Optional label for this chunk"
          value={current.name}
          onChange={(e) => update({ name: e.target.value })}
        />
      </div>

      <div style={STYLES.section}>
        <div style={STYLES.sectionTitle}>Map File</div>
        <div style={STYLES.row}>
          <select
            style={STYLES.select}
            value={current.filename}
            onChange={(e) => update({ filename: e.target.value })}
            disabled={!mapFiles}
          >
            {/* An existing chunk can switch map files, but not go without one. */}
            {!(chunk && chunk.filename) && <option value="">-- Select a Map File --</option>}
            {/* Keep showing the chunk's own file while the list loads, or if it's gone from maps/. */}
            {current.filename && (!mapFiles || isMissing) && (
              <option value={current.filename}>{current.filename}{isMissing ? ' (missing)' : ''}</option>
            )}
            {(mapFiles || []).map(file => (
              <option key={file} value={file}>{file}</option>
            ))}
          </select>
          <button type="button" style={STYLES.createBtn} onClick={() => setShowCreateModal(true)} title="Create new map file">
            <FilePlus size={16} />
          </button>
        </div>
        {chunk && chunk.filename && (
          <button
            onClick={() => onOpenEditor(chunk.filename)}
            disabled={isMissing}
            style={{ ...STYLES.wideBtn, ...STYLES.openEditorBtn }}
          >
            <MapIcon size={16} /> Open in Map Editor
          </button>
        )}
      </div>

      {!chunk && (
        <div style={STYLES.section}>
          <button onClick={() => onAdd(draft)} disabled={!draft.filename} style={STYLES.wideBtn}>
            <Plus size={16} /> Add
          </button>
        </div>
      )}

      {showCreateModal && (
        <CreateMapModal
          onCancel={() => setShowCreateModal(false)}
          onConfirm={handleCreateNewMap}
        />
      )}
    </div>
  )
}

export default MapChunkSidebar
