import React, { useState, useEffect } from 'react';
import { useProject } from '../ProjectContext';
import { useAlert } from '../AlertContext';
import AssetPickerModal from './AssetPickerModal';
import { getAssetMediaUrl } from './AssetPreview';
import { Info, Folder, FileCode, Tag, Play } from 'lucide-react';

const PNG_ONLY = ['.png'];

interface EditProjectInfoProps {
  onDirty: () => void;
}

const EditProjectInfo: React.FC<EditProjectInfoProps> = ({ onDirty }) => {
  const { projectData, setProjectData } = useProject();
  const [runtimes, setRuntimes] = useState<{name: string, directory: string, code: string}[]>([]);
  const showAlert = useAlert();
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [iconSize, setIconSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const fetchRuntimes = async () => {
      const data = await window.electron.getRuntimes();
      setRuntimes(data.runtimes);
    };
    fetchRuntimes();
  }, []);

  if (!projectData) return null;

  const project = projectData.project;
  const projectDir = projectData.filePath.substring(0, Math.max(projectData.filePath.lastIndexOf('/'), projectData.filePath.lastIndexOf('\\')));

  const handleIconSelected = (file: string) => {
    setShowIconPicker(false);
    const img = new Image();
    img.onload = () => {
      const { naturalWidth: w, naturalHeight: h } = img;
      if (w !== h) {
        showAlert(`"${file.replace(/^res\//, '')}" is ${w}x${h}. A game icon must be square.`);
      } else if (w !== 128 && w !== 256) {
        showAlert(`"${file.replace(/^res\//, '')}" is ${w}x${h}. A game icon must be 128x128 or 256x256 so it works on every platform.`);
      } else {
        updateField('iconFile', file);
        setIconSize({ w, h });
      }
    };
    img.onerror = () => showAlert(`Could not read "${file}".`);
    img.src = getAssetMediaUrl(projectData.filePath, file);
  };

  const updateField = (field: string, value: any) => {
    setProjectData({
      ...projectData,
      project: {
        ...projectData.project,
        [field]: value
      }
    });
    onDirty();
  };

  return (
    <div className="main-area">
      <div className="tab-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Info size={20} />
          <h2>Project Information</h2>
        </div>
      </div>

      <div className="edit-area" style={{ padding: '20px', maxWidth: '800px' }}>
        <section style={{ marginBottom: '30px', backgroundColor: '#2d2d2d', padding: '20px', borderRadius: '8px' }}>
          <h3 style={{ marginBottom: '15px', borderBottom: '1px solid #454545', paddingBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Tag size={18} /> General
          </h3>
          <div className="form-group" style={{ marginBottom: '15px' }}>
            <label>Project Name</label>
            <input 
              type="text" 
              value={project.projectName || ''} 
              onChange={(e) => updateField('projectName', e.target.value)}
              placeholder="Enter project name..."
            />
          </div>
          <div className="form-group" style={{ marginBottom: '15px' }}>
            <label>Project Version</label>
            <input
              type="text"
              value={project.projectVersion || ''}
              onChange={(e) => updateField('projectVersion', e.target.value)}
              placeholder="0.1.0"
            />
          </div>
          <div className="form-group" style={{ marginBottom: '15px' }}>
            <label>Game Icon</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '48px', height: '48px', backgroundColor: '#1e1e1e', border: '1px solid #454545', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {project.iconFile && (
                  <img
                    src={getAssetMediaUrl(projectData.filePath, project.iconFile)}
                    alt="Game icon"
                    style={{ maxWidth: '100%', maxHeight: '100%', imageRendering: 'pixelated' }}
                    onLoad={(e) => setIconSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                  />
                )}
              </div>
              <span style={{ flexGrow: 1, fontSize: '0.9rem', color: project.iconFile ? '#ccc' : '#858585' }}>
                {project.iconFile ? project.iconFile.replace(/^res\//, '') : '(Default icon)'}
              </span>
              <button type="button" onClick={() => setShowIconPicker(true)}>Choose...</button>
              {project.iconFile && (
                <button type="button" className="secondary" onClick={() => { updateField('iconFile', undefined); setIconSize(null); }}>Clear</button>
              )}
            </div>
            {project.iconFile && iconSize && iconSize.w !== iconSize.h && (
              <div style={{ fontSize: '0.8rem', color: '#d7ba7d', marginTop: '4px' }}>
                This image is {iconSize.w}x{iconSize.h}; builds will fail until you pick a valid icon.
              </div>
            )}
            <div style={{ fontSize: '0.8rem', color: '#858585', marginTop: '4px' }}>
              Used for built games. Must be a square PNG, 128x128 or 256x256.
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: '15px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
               <Play size={14} /> Runtime
            </label>
            <select 
              value={project.runtimeCode || ''} 
              onChange={(e) => updateField('runtimeCode', e.target.value)}
              style={{ width: '100%', padding: '8px', backgroundColor: '#3c3c3c', border: '1px solid #454545', color: 'white', borderRadius: '4px' }}
            >
              <option value="">Select a runtime...</option>
              {runtimes.map(r => (
                <option key={r.code} value={r.code}>{r.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Project Path</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#858585', padding: '8px', backgroundColor: '#1e1e1e', borderRadius: '4px' }}>
              <Folder size={14} />
              <span style={{ fontSize: '0.9rem', wordBreak: 'break-all', flexGrow: 1 }}>{projectDir}</span>
              <button
                type="button"
                onClick={() => window.electron.openInExplorer(projectDir)}
                style={{ whiteSpace: 'nowrap' }}
              >
                Open in Explorer
              </button>
            </div>
          </div>
          <div className="form-group" style={{ marginTop: '10px' }}>
            <label>Main File</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#858585', padding: '8px', backgroundColor: '#1e1e1e', borderRadius: '4px' }}>
              <FileCode size={14} />
              <span style={{ fontSize: '0.9rem' }}>{projectData.filePath.split(/[/\\]/).pop()}</span>
            </div>
          </div>
        </section>

        <section style={{ backgroundColor: '#2d2d2d', padding: '20px', borderRadius: '8px' }}>
          <h3 style={{ marginBottom: '15px', borderBottom: '1px solid #454545', paddingBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileCode size={18} /> Metadata
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <div className="form-group">
              <label>Template Code</label>
              <input type="text" value={project.templateCode || 'None'} readOnly style={{ opacity: 0.7 }} />
            </div>
            <div className="form-group">
              <label>Template Version</label>
              <input type="text" value={project.templateVersion || 'N/A'} readOnly style={{ opacity: 0.7 }} />
            </div>
            <div className="form-group">
              <label>Studio Version</label>
              <input type="text" value={project.studioVersion} readOnly style={{ opacity: 0.7 }} />
            </div>
            <div className="form-group">
              <label>Arthurian Version</label>
              <input type="text" value={project.arthurianVersion} readOnly style={{ opacity: 0.7 }} />
            </div>
          </div>
        </section>
      </div>

      {showIconPicker && (
        <AssetPickerModal
          prefix="res/"
          allowedExtensions={PNG_ONLY}
          title="Select Game Icon"
          onSelect={handleIconSelected}
          onCancel={() => setShowIconPicker(false)}
        />
      )}
    </div>
  );
};

export default EditProjectInfo;
