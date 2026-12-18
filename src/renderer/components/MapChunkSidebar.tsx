import React, { useState, useEffect } from 'react'
import { Trash2, Map as MapIcon, FilePlus, Plus } from 'lucide-react'
import { ScenarioMap } from '../types/ScenarioEntityTypes'
import { useProject } from '../ProjectContext'
import { useAlert } from '../AlertContext'
import { useConfirm } from '../ConfirmContext'
import CreateMapModal from './CreateMapModal'
import mapStructure from '../mapStructure.json'

interface MapChunkSidebarProps {
  /** The chunk in the selected cell, or null to fill in a new one for it. */
  chunk: ScenarioMap | null;
  x: number;
  y: number;
  onAdd: (chunk: ScenarioMap) => void;
  /** Called on every edit to an existing chunk; the project's Save button writes it to disk. */
  onChange: (updated: ScenarioMap) => void;
  onDelete: () => void;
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
  openEditorBtn: { marginTop: '10px' } as React.CSSProperties,
  deleteBtn: { backgroundColor: '#ff4444' } as React.CSSProperties
};

/** Give this a `key` per cell, so what's typed for a new chunk doesn't carry over to another cell. */
const MapChunkSidebar: React.FC<MapChunkSidebarProps> = ({ chunk, x, y, onAdd, onChange, onDelete, onOpenEditor }) => {
  const { projectData } = useProject();
  const showAlert = useAlert();
  const confirm = useConfirm();
  const [mapFiles, setMapFiles] = useState<string[] | null>(null); // null until loaded
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [draft, setDraft] = useState<ScenarioMap>({ name: '', filename: '', x, y });

  const current = chunk || draft;

  const update = (changes: Partial<ScenarioMap>) => {
    const updated = { ...current, ...changes };
    if (chunk) onChange(updated);
    else setDraft(updated);
  };

  const fetchMapFiles = async () => {
    if (!projectData) return;
    let files: string[] = [];
    try {
      const lastSlash = Math.max(projectData.filePath.lastIndexOf('/'), projectData.filePath.lastIndexOf('\\'));
      const projectDir = projectData.filePath.substring(0, lastSlash);
      const mapsDir = projectDir + (projectDir.includes('/') ? '/maps' : '\\maps');
      files = await window.electron.listFiles(mapsDir) || [];
    } catch (e) {
      console.error('Error listing map files:', e);
    }
    setMapFiles(files
      .filter((f: string) => f.toLowerCase().endsWith('.json'))
      .sort((a: string, b: string) => a.localeCompare(b)));
  };

  useEffect(() => {
    fetchMapFiles();
  }, [projectData?.filePath]);

  const handleCreateNewMap = async (filename: string, floors: number) => {
    if (!projectData) return;

    try {
        const lastSlash = Math.max(projectData.filePath.lastIndexOf('/'), projectData.filePath.lastIndexOf('\\'));
        const projectDir = projectData.filePath.substring(0, lastSlash);
        const isSlash = projectDir.includes('/');
        const mapsDir = projectDir + (isSlash ? '/maps' : '\\maps');
        const fullPath = mapsDir + (isSlash ? '/' : '\\') + filename;
        const scenarioPath = projectDir + (isSlash ? '/data/scenario.json' : '\\data\\scenario.json');

        // Generate layer structure
        const layers: any[] = [];
        let nextLayerId = 1;
        
        // Load scenario info for chunk size from the data/scenario.json file
        const scenarioContent = await window.electron.loadFile(scenarioPath);
        if (!scenarioContent) {
            throw new Error(`Could not load scenario file at ${scenarioPath}`);
        }
        const scenarioJson = JSON.parse(scenarioContent);
        
        const { chunkSize, tileWidth, tileHeight } = scenarioJson.config;
        
        if (chunkSize === undefined || tileWidth === undefined || tileHeight === undefined) {
            throw new Error("Missing required configuration (chunkSize, tileWidth, or tileHeight) in scenario.json");
        }
        
        const width = chunkSize;
        const height = chunkSize;

        for (let f = 1; f <= floors; f++) {
            const prefix = f > 1 ? `${f} ` : "";
            mapStructure.layers.forEach(baseLayer => {
                const layer: any = {
                    id: nextLayerId++,
                    name: `${prefix}${baseLayer.name}`,
                    opacity: 1,
                    type: baseLayer.type,
                    visible: baseLayer.visible !== false,
                    x: 0,
                    y: 0
                };

                if (baseLayer.type === "tilelayer") {
                    layer.width = width;
                    layer.height = height;
                    layer.data = new Array(width * height).fill(0);
                } else if (baseLayer.type === "objectgroup") {
                    layer.draworder = "topdown";
                    layer.objects = [];
                }

                layers.push(layer);
            });
        }

        const newMap = {
            width,
            height,
            tilewidth: tileWidth,
            tileheight: tileHeight,
            layers: layers,
            nextobjectid: 1,
            orientation: "orthogonal",
            renderorder: "right-down",
            tiledversion: "1.0.3",
            tilesets: mapStructure.tilesets || [],
            type: "map",
            version: 1
        };

        const success = await window.electron.saveData(fullPath, newMap);
        if (success) {
            await fetchMapFiles();
            update({ filename });
            setShowCreateModal(false);
        } else {
            showAlert('Failed to create new map file.');
        }
    } catch (e) {
        console.error('Error creating new map:', e);
        showAlert(`Error creating new map: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleDelete = async () => {
    if (await confirm(`Are you sure you want to remove chunk at ${x},${y} from the world? This won't delete the related map file.`)) {
      onDelete();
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

      <div style={STYLES.section}>
        {chunk ? (
          <button onClick={handleDelete} style={{ ...STYLES.wideBtn, ...STYLES.deleteBtn }}>
            <Trash2 size={16} /> Delete
          </button>
        ) : (
          <button onClick={() => onAdd(draft)} disabled={!draft.filename} style={STYLES.wideBtn}>
            <Plus size={16} /> Add
          </button>
        )}
      </div>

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
