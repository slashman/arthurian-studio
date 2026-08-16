import React, { useState } from 'react'
import { Save, Search, Image as ImageIcon, Layers, Type, Volume2 } from 'lucide-react'
import { AssetDefinition, AssetType } from '../types/AssetEntityTypes'
import AssetPickerModal from './AssetPickerModal'
import { getAssetMediaUrl } from './AssetPreview'
import { useProject } from '../ProjectContext'

interface EditAssetModalProps {
  editingItem: Partial<AssetDefinition>;
  editIndex: number;
  onCancel: () => void;
  onConfirm: () => void;
  onUpdateItem: (updated: Partial<AssetDefinition>) => void;
}

const cancelBtnStyle: React.CSSProperties = { backgroundColor: '#444' };
const browseBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' };
const numberInputStyle: React.CSSProperties = { width: '90px' };
const dimRowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '12px' };
const dimLabelStyle: React.CSSProperties = { fontSize: '0.75rem', color: '#888', display: 'block', marginBottom: '4px' };
const dimUnitStyle: React.CSSProperties = { marginTop: '18px', fontSize: '0.85rem', color: '#888' };
const xDividerStyle: React.CSSProperties = { marginTop: '18px', color: '#666' };
const sectionLabelStyle: React.CSSProperties = { fontSize: '0.9rem', color: '#888', display: 'block', marginBottom: '8px' };
const hintStyle: React.CSSProperties = { fontSize: '0.75rem', color: '#777', marginTop: '6px' };
const previewInfoStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: '4px' };
const previewKeyStyle: React.CSSProperties = { fontWeight: 'bold', color: '#4ec9b0', fontSize: '0.85rem' };
const previewSubStyle: React.CSSProperties = { fontSize: '0.75rem', color: '#858585' };

const EditAssetModal: React.FC<EditAssetModalProps> = ({
  editingItem,
  editIndex,
  onCancel,
  onConfirm,
  onUpdateItem
}) => {
  const { projectData } = useProject();
  const [pickerTarget, setPickerTarget] = useState<'url' | 'textureUrl' | 'atlasUrl' | null>(null);

  const currentType: AssetType = (editingItem.type as AssetType) || 'image';

  const handleTypeChange = (newType: AssetType) => {
    if (newType === currentType) return;

    if (newType === 'image') {
      onUpdateItem({
        key: editingItem.key || '',
        type: 'image',
        url: (editingItem as any).url || (editingItem as any).textureUrl || ''
      });
    } else if (newType === 'spritesheet') {
      onUpdateItem({
        key: editingItem.key || '',
        type: 'spritesheet',
        url: (editingItem as any).url || (editingItem as any).textureUrl || '',
        width: (editingItem as any).width || 16,
        height: (editingItem as any).height || 16
      });
    } else if (newType === 'bitmapFont') {
      onUpdateItem({
        key: editingItem.key || '',
        type: 'bitmapFont',
        textureUrl: (editingItem as any).url || (editingItem as any).textureUrl || '',
        atlasUrl: (editingItem as any).atlasUrl || ''
      });
    } else if (newType === 'audio') {
      onUpdateItem({
        key: editingItem.key || '',
        type: 'audio',
        url: (editingItem as any).url || ''
      });
    }
  };

  const isFormValid = () => {
    if (!editingItem.key || !editingItem.key.trim()) return false;
    if (currentType === 'image' && !(editingItem as any).url) return false;
    if (currentType === 'spritesheet') {
      const s = editingItem as any;
      if (!s.url || !s.width || !s.height) return false;
    }
    if (currentType === 'bitmapFont') {
      const f = editingItem as any;
      if (!f.textureUrl || !f.atlasUrl) return false;
    }
    if (currentType === 'audio' && !(editingItem as any).url) return false;
    return true;
  };

  const getPickerExtensions = (): string[] | undefined => {
    if (pickerTarget === 'atlasUrl') {
      return ['.xml', '.fnt', '.json', '.txt'];
    }
    if (pickerTarget === 'url' && currentType === 'audio') {
      return ['.mp3', '.ogg', '.wav', '.m4a', '.aac', '.flac'];
    }
    if (pickerTarget === 'url' || pickerTarget === 'textureUrl') {
      return ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'];
    }
    return undefined;
  };

  const getPickerTitle = (): string => {
    if (pickerTarget === 'atlasUrl') return 'Select Font Atlas/Descriptor (res/*.xml, *.fnt, *.json)';
    if (pickerTarget === 'url' && currentType === 'audio') return 'Select Audio File (res/*.mp3, *.ogg, *.wav)';
    if (pickerTarget === 'textureUrl') return 'Select Font Texture (res/*.png, *.jpg)';
    return 'Select Image File (res/*.png, *.jpg, *.webp)';
  };

  const handlePickerSelect = (selectedPath: string) => {
    if (pickerTarget === 'url') {
      onUpdateItem({ ...editingItem, url: selectedPath });
    } else if (pickerTarget === 'textureUrl') {
      onUpdateItem({ ...editingItem, textureUrl: selectedPath });
    } else if (pickerTarget === 'atlasUrl') {
      onUpdateItem({ ...editingItem, atlasUrl: selectedPath });
    }
    setPickerTarget(null);
  };

  const getUrlString = (val: any): string => {
    if (Array.isArray(val)) return val.join(', ');
    return val || '';
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-asset-content">
        <div className="modal-header">
          <h3>{editIndex >= 0 ? 'Edit Asset' : 'Add Asset'}</h3>
        </div>

        <div className="modal-body">
          {/* Asset Key */}
          <div className="form-group">
            <label>Asset Key</label>
            <input 
              value={editingItem.key || ''} 
              onChange={(e) => onUpdateItem({ ...editingItem, key: e.target.value })} 
              placeholder="e.g. title_logo, player_sheet, main_font, bgm_town"
              autoFocus
            />
            <div style={hintStyle}>Unique cache key referenced in game scripts and engine loaders.</div>
          </div>

          {/* Asset Type Tabs */}
          <div className="form-group">
            <label>Asset Type</label>
            <div className="type-selector-tabs">
              <button 
                type="button"
                className={`type-selector-tab ${currentType === 'image' ? 'active' : ''}`}
                onClick={() => handleTypeChange('image')}
              >
                <ImageIcon size={16} />
                <span>Image</span>
              </button>
              <button 
                type="button"
                className={`type-selector-tab ${currentType === 'spritesheet' ? 'active' : ''}`}
                onClick={() => handleTypeChange('spritesheet')}
              >
                <Layers size={16} />
                <span>Spritesheet</span>
              </button>
              <button 
                type="button"
                className={`type-selector-tab ${currentType === 'bitmapFont' ? 'active' : ''}`}
                onClick={() => handleTypeChange('bitmapFont')}
              >
                <Type size={16} />
                <span>Bitmap Font</span>
              </button>
              <button 
                type="button"
                className={`type-selector-tab ${currentType === 'audio' ? 'active' : ''}`}
                onClick={() => handleTypeChange('audio')}
              >
                <Volume2 size={16} />
                <span>Audio</span>
              </button>
            </div>
          </div>

          {/* Type-Specific Fields */}
          {currentType === 'image' && (
            <div className="form-group">
              <label>Image File (in res/)</label>
              <div className="asset-file-input-group">
                <input 
                  value={getUrlString((editingItem as any).url)} 
                  onChange={(e) => onUpdateItem({ ...editingItem, url: e.target.value })}
                  placeholder="e.g. dialogBack.png or title.png"
                />
                <button 
                  type="button"
                  onClick={() => setPickerTarget('url')}
                  style={browseBtnStyle}
                >
                  <Search size={14} /> Browse
                </button>
              </div>
              {(editingItem as any).url && (
                <div className="asset-preview-card">
                  <div className="asset-preview-card-img">
                    <img 
                      key={getAssetMediaUrl(projectData?.filePath, (editingItem as any).url)}
                      src={getAssetMediaUrl(projectData?.filePath, (editingItem as any).url)} 
                      alt="Preview"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>
                  <div style={previewInfoStyle}>
                    <div style={previewKeyStyle}>Image Preview</div>
                    <div style={previewSubStyle}>res/{getUrlString((editingItem as any).url)}</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {currentType === 'spritesheet' && (
            <>
              <div className="form-group">
                <label>Spritesheet File (in res/)</label>
                <div className="asset-file-input-group">
                  <input 
                    value={getUrlString((editingItem as any).url)} 
                    onChange={(e) => onUpdateItem({ ...editingItem, url: e.target.value })}
                    placeholder="e.g. player.png or mobs.png"
                  />
                  <button 
                    type="button"
                    onClick={() => setPickerTarget('url')}
                    style={browseBtnStyle}
                  >
                    <Search size={14} /> Browse
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label style={sectionLabelStyle}>Frame Dimensions</label>
                <div style={dimRowStyle}>
                  <div>
                    <span style={dimLabelStyle}>Frame Width</span>
                    <input 
                      type="number"
                      min="1"
                      style={numberInputStyle}
                      value={(editingItem as any).width || ''} 
                      onChange={(e) => onUpdateItem({ ...editingItem, width: parseInt(e.target.value) || 0 })}
                      placeholder="e.g. 16"
                    />
                  </div>
                  <span style={xDividerStyle}>x</span>
                  <div>
                    <span style={dimLabelStyle}>Frame Height</span>
                    <input 
                      type="number"
                      min="1"
                      style={numberInputStyle}
                      value={(editingItem as any).height || ''} 
                      onChange={(e) => onUpdateItem({ ...editingItem, height: parseInt(e.target.value) || 0 })}
                      placeholder="e.g. 16"
                    />
                  </div>
                  <span style={dimUnitStyle}>pixels</span>
                </div>
              </div>

              {(editingItem as any).url && (
                <div className="asset-preview-card">
                  <div className="asset-preview-card-img">
                    <img 
                      key={getAssetMediaUrl(projectData?.filePath, (editingItem as any).url)}
                      src={getAssetMediaUrl(projectData?.filePath, (editingItem as any).url)} 
                      alt="Preview"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>
                  <div style={previewInfoStyle}>
                    <div style={previewKeyStyle}>Spritesheet Preview</div>
                    <div style={previewSubStyle}>
                      Frames: {(editingItem as any).width || 0} &times; {(editingItem as any).height || 0} px
                    </div>
                    <div style={previewSubStyle}>res/{getUrlString((editingItem as any).url)}</div>
                  </div>
                </div>
              )}
            </>
          )}

          {currentType === 'bitmapFont' && (
            <>
              <div className="form-group">
                <label>Font Texture (Image in res/)</label>
                <div className="asset-file-input-group">
                  <input 
                    value={(editingItem as any).textureUrl || ''} 
                    onChange={(e) => onUpdateItem({ ...editingItem, textureUrl: e.target.value })}
                    placeholder="e.g. font.png or grayFont.png"
                  />
                  <button 
                    type="button"
                    onClick={() => setPickerTarget('textureUrl')}
                    style={browseBtnStyle}
                  >
                    <Search size={14} /> Browse
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label>Font Atlas / Descriptor (XML / FNT / JSON in res/)</label>
                <div className="asset-file-input-group">
                  <input 
                    value={(editingItem as any).atlasUrl || ''} 
                    onChange={(e) => onUpdateItem({ ...editingItem, atlasUrl: e.target.value })}
                    placeholder="e.g. font.fnt or font.xml"
                  />
                  <button 
                    type="button"
                    onClick={() => setPickerTarget('atlasUrl')}
                    style={browseBtnStyle}
                  >
                    <Search size={14} /> Browse
                  </button>
                </div>
              </div>

              {(editingItem as any).textureUrl && (
                <div className="asset-preview-card">
                  <div className="asset-preview-card-img">
                    <img 
                      key={getAssetMediaUrl(projectData?.filePath, (editingItem as any).textureUrl)}
                      src={getAssetMediaUrl(projectData?.filePath, (editingItem as any).textureUrl)} 
                      alt="Preview"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>
                  <div style={previewInfoStyle}>
                    <div style={previewKeyStyle}>Bitmap Font Texture</div>
                    <div style={previewSubStyle}>Texture: res/{(editingItem as any).textureUrl}</div>
                    <div style={previewSubStyle}>Atlas: res/{(editingItem as any).atlasUrl || 'None selected'}</div>
                  </div>
                </div>
              )}
            </>
          )}

          {currentType === 'audio' && (
            <div className="form-group">
              <label>Audio File (in res/)</label>
              <div className="asset-file-input-group">
                <input 
                  value={getUrlString((editingItem as any).url)} 
                  onChange={(e) => onUpdateItem({ ...editingItem, url: e.target.value })}
                  placeholder="e.g. lute.ogg or harpsichord.ogg"
                />
                <button 
                  type="button"
                  onClick={() => setPickerTarget('url')}
                  style={browseBtnStyle}
                >
                  <Search size={14} /> Browse
                </button>
              </div>

              {(editingItem as any).url && (
                <div className="asset-preview-card">
                  <div style={{ flexGrow: 1 }}>
                    <div style={previewKeyStyle}>Audio Preview</div>
                    <div style={previewSubStyle}>res/{getUrlString((editingItem as any).url)}</div>
                    <audio 
                      controls 
                      key={getAssetMediaUrl(projectData?.filePath, (editingItem as any).url)}
                      src={getAssetMediaUrl(projectData?.filePath, (editingItem as any).url)} 
                      className="asset-audio-player"
                    >
                      Your browser does not support the audio element.
                    </audio>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" onClick={onCancel} style={cancelBtnStyle}>Cancel</button>
          <button 
            type="button" 
            onClick={onConfirm} 
            disabled={!isFormValid()}
            style={!isFormValid() ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
          >
            <Save size={16} /> {editIndex >= 0 ? 'Update' : 'Add'}
          </button>
        </div>
      </div>

      {pickerTarget && (
        <AssetPickerModal 
          prefix=""
          allowedExtensions={getPickerExtensions()}
          title={getPickerTitle()}
          onSelect={handlePickerSelect}
          onCancel={() => setPickerTarget(null)}
        />
      )}
    </div>
  )
}

export default EditAssetModal
