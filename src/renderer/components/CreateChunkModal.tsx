import React, { useState } from 'react'
import { useAlert } from '../AlertContext'
import { useMapFiles } from '../hooks/useMapFiles'
import NewMapFields, { withMapExtension } from './NewMapFields'

interface CreateChunkModalProps {
  x: number;
  y: number;
  onCancel: () => void;
  /** Called with the chunk's map file, which exists by then. */
  onConfirm: (filename: string) => void;
}

const STYLES = {
  option: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', cursor: 'pointer' } as React.CSSProperties,
  radio: { width: 'auto', margin: 0 } as React.CSSProperties,
  fields: { margin: '0 0 15px 24px' } as React.CSSProperties,
  select: { width: '100%', padding: '8px', boxSizing: 'border-box' } as React.CSSProperties
};

const CreateChunkModal: React.FC<CreateChunkModalProps> = ({ x, y, onCancel, onConfirm }) => {
  const showAlert = useAlert();
  const { mapFiles, createMap } = useMapFiles();
  const [source, setSource] = useState<'new' | 'existing'>('new');
  const [newFilename, setNewFilename] = useState('');
  const [floors, setFloors] = useState(1);
  const [existingFilename, setExistingFilename] = useState('');
  const [creating, setCreating] = useState(false);

  const handleConfirm = async () => {
    if (source === 'existing') {
      onConfirm(existingFilename);
      return;
    }
    const filename = withMapExtension(newFilename.trim());
    setCreating(true);
    try {
      await createMap(filename, floors);
      onConfirm(filename);
    } catch (e) {
      console.error('Error creating new map:', e);
      showAlert(`Error creating new map: ${e instanceof Error ? e.message : String(e)}`);
      setCreating(false);
    }
  };

  const isComplete = source === 'new' ? !!newFilename.trim() : !!existingFilename;

  return (
    <div className="modal-overlay" style={{ zIndex: 2000 }}>
      <div className="modal-content">
        <div className="modal-header">
          <h3>Create Chunk at [{x}, {y}]</h3>
        </div>

        <div className="modal-body">
          <label style={STYLES.option}>
            <input type="radio" name="map-source" style={STYLES.radio} checked={source === 'new'} onChange={() => setSource('new')} />
            Create a new map file
          </label>
          {source === 'new' && (
            <div style={STYLES.fields}>
              <NewMapFields
                filename={newFilename}
                floors={floors}
                onChangeFilename={setNewFilename}
                onChangeFloors={setFloors}
              />
            </div>
          )}

          <label style={STYLES.option}>
            <input type="radio" name="map-source" style={STYLES.radio} checked={source === 'existing'} onChange={() => setSource('existing')} />
            Use an existing map file
          </label>
          {source === 'existing' && (
            <div style={STYLES.fields}>
              <select
                style={STYLES.select}
                value={existingFilename}
                onChange={(e) => setExistingFilename(e.target.value)}
                disabled={!mapFiles}
              >
                <option value="">-- Select a Map File --</option>
                {(mapFiles || []).map(file => (
                  <option key={file} value={file}>{file}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button onClick={onCancel} disabled={creating} style={{ backgroundColor: '#444' }}>Cancel</button>
          <button onClick={handleConfirm} disabled={!isComplete || creating}>Create Chunk</button>
        </div>
      </div>
    </div>
  );
};

export default CreateChunkModal;
