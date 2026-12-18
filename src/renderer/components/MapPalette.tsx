import React from 'react'
import { Map as MapIcon } from 'lucide-react'

interface MapPaletteProps {
  /** Null until loaded. */
  mapFiles: string[] | null;
  activeMap: string | null;
  onSelectMap: (filename: string) => void;
}

const STYLES = {
  container: { flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } as React.CSSProperties,
  header: { padding: '10px', borderBottom: '1px solid #333', background: '#333', fontWeight: 'bold', fontSize: '0.9rem' } as React.CSSProperties,
  list: { flexGrow: 1, minHeight: 0, overflowY: 'auto', padding: '10px' } as React.CSSProperties,
  item: (active: boolean) => ({ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px', marginBottom: '5px', background: active ? '#094771' : '#37373d', outline: active ? '1px solid #007acc' : 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.85rem' }) as React.CSSProperties,
  itemName: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as React.CSSProperties,
  hint: { fontSize: '0.8rem', color: '#888' } as React.CSSProperties
};

/** The project's map files, to pick the one the stamp, clone and fill tools place. */
const MapPalette: React.FC<MapPaletteProps> = ({ mapFiles, activeMap, onSelectMap }) => (
  <div style={STYLES.container}>
    <div style={STYLES.header}>Map Palette</div>
    <div style={STYLES.list}>
      {mapFiles && mapFiles.length === 0 && (
        <div style={STYLES.hint}>This project has no map files yet. Select a cell to create one.</div>
      )}
      {(mapFiles || []).map(file => (
        <div key={file} title={file} onClick={() => onSelectMap(file)} style={STYLES.item(file === activeMap)}>
          <MapIcon size={14} style={{ flexShrink: 0 }} />
          <span style={STYLES.itemName}>{file}</span>
        </div>
      ))}
    </div>
  </div>
);

export default MapPalette
