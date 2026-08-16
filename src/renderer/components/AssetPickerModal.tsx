import React, { useState, useEffect, useMemo } from 'react'
import { Search, X, Music, FileText, File } from 'lucide-react'
import { useProject } from '../ProjectContext'
import { getAssetMediaUrl } from './AssetPreview'

interface AssetPickerModalProps {
  onSelect: (path: string) => void;
  onCancel: () => void;
  allowedExtensions?: string[];
  title?: string;
  prefix?: string;
}

const isImageFile = (filename: string): boolean => {
  const ext = filename.toLowerCase();
  return ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.webp') || ext.endsWith('.gif') || ext.endsWith('.bmp');
};

const isAudioFile = (filename: string): boolean => {
  const ext = filename.toLowerCase();
  return ext.endsWith('.mp3') || ext.endsWith('.ogg') || ext.endsWith('.wav') || ext.endsWith('.m4a') || ext.endsWith('.aac') || ext.endsWith('.flac');
};

const isDataOrFontFile = (filename: string): boolean => {
  const ext = filename.toLowerCase();
  return ext.endsWith('.xml') || ext.endsWith('.fnt') || ext.endsWith('.json') || ext.endsWith('.txt');
};

const modalOverlayStyle: React.CSSProperties = { zIndex: 3000 };
const closeBtnStyle: React.CSSProperties = { background: 'transparent', border: 'none', color: '#888', cursor: 'pointer' };
const modalBodyStyle: React.CSSProperties = { flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' };
const searchInputStyle: React.CSSProperties = { paddingLeft: '35px', width: '100%' };
const searchIconStyle: React.CSSProperties = { position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#666' };
const fileListContainerStyle: React.CSSProperties = { flexGrow: 1, overflowY: 'auto', background: '#111', borderRadius: '4px', padding: '10px' };
const cancelBtnStyle: React.CSSProperties = { backgroundColor: '#444' };
const emptyTextStyle: React.CSSProperties = { textAlign: 'center', padding: '20px', color: '#666' };
const fallbackIconStyle: React.CSSProperties = { color: '#666' };

const AssetPickerModal: React.FC<AssetPickerModalProps> = ({ 
  onSelect, 
  onCancel, 
  allowedExtensions,
  title,
  prefix = ''
}) => {
  const { projectData } = useProject();
  const [files, setFiles] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadFiles = async () => {
      if (!projectData) return;
      
      const lastSlash = Math.max(projectData.filePath.lastIndexOf('/'), projectData.filePath.lastIndexOf('\\'));
      const projectDir = projectData.filePath.substring(0, lastSlash);
      const resDir = projectDir + (projectDir.includes('/') ? '/' : '\\') + 'res';
      
      const allFiles = await window.electron.listFiles(resDir);
      
      if (allowedExtensions && allowedExtensions.length > 0) {
        const lowerExts = allowedExtensions.map(e => e.toLowerCase());
        setFiles(allFiles.filter(f => {
          const lower = f.toLowerCase();
          return lowerExts.some(ext => lower.endsWith(ext));
        }));
      } else {
        setFiles(allFiles);
      }
      setLoading(false);
    };
    
    loadFiles();
  }, [projectData, allowedExtensions]);

  const filteredFiles = useMemo(() => {
    return files.filter(f => f.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [files, searchTerm]);

  if (!projectData) return null;

  const renderFileIcon = (filename: string) => {
    if (isImageFile(filename)) {
      return (
        <img 
          src={getAssetMediaUrl(projectData.filePath, filename)} 
          alt={filename}
          className="asset-preview-img"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      );
    }
    if (isAudioFile(filename)) {
      return <Music size={32} color="#4fc1ff" />;
    }
    if (isDataOrFontFile(filename)) {
      return <FileText size={32} color="#dcdcaa" />;
    }
    return <File size={32} style={fallbackIconStyle} />;
  };

  const displayTitle = title || (allowedExtensions && allowedExtensions.length > 0 
    ? `Select Asset (res/*${allowedExtensions.join(', *')})` 
    : 'Select Asset (res/*)');

  return (
    <div className="modal-overlay" style={modalOverlayStyle}>
      <div className="modal-content asset-picker-content">
        <div className="modal-header">
          <h3>{displayTitle}</h3>
          <button onClick={onCancel} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={modalBodyStyle}>
          <div className="form-group">
            <div style={{ position: 'relative' }}>
              <Search size={16} style={searchIconStyle} />
              <input 
                placeholder="Filter files..." 
                style={searchInputStyle}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoFocus
              />
            </div>
          </div>

          <div style={fileListContainerStyle}>
            {loading ? (
              <div style={emptyTextStyle}>Loading assets...</div>
            ) : filteredFiles.length === 0 ? (
              <div style={emptyTextStyle}>
                {searchTerm ? 'No assets match your search.' : 'No matching files found in res/ folder.'}
              </div>
            ) : (
              <div className="asset-picker-grid">
                {filteredFiles.map((file, idx) => (
                  <div 
                    key={idx}
                    className="asset-picker-card"
                    onClick={() => onSelect(`${prefix}${file}`)}
                  >
                    <div className="asset-picker-card-preview">
                      {renderFileIcon(file)}
                    </div>
                    <div className="asset-picker-card-name">{file}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="modal-actions">
          <button onClick={onCancel} style={cancelBtnStyle}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

export default AssetPickerModal
