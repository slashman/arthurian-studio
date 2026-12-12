import React, { useState, useMemo } from 'react'
import { Plus, Trash2, Edit3, Save, BookOpen, Search, Image as ImageIcon, Layers, Type, Volume2 } from 'lucide-react'
import { AssetDefinition, AssetType } from '../types/AssetEntityTypes'
import AssetPreview from './AssetPreview'
import { useConfirm } from '../ConfirmContext'

interface EditAssetsProps {
  items: AssetDefinition[];
  onAddItem: () => void;
  onEditItem: (item: AssetDefinition, index: number) => void;
  onDeleteItem: (index: number) => void;
  onSave: () => void;
}

const actionRowStyle: React.CSSProperties = { display: 'flex', gap: '5px' };
const deleteBtnStyle: React.CSSProperties = { background: 'transparent', border: 'none', color: '#ff4444', cursor: 'pointer' };
const editBtnStyle: React.CSSProperties = { background: 'transparent', border: 'none', color: '#888', cursor: 'pointer' };
const subDescStyle: React.CSSProperties = { color: '#888', marginBottom: '20px' };
const keyColStyle: React.CSSProperties = { fontWeight: 'bold', color: '#4ec9b0', fontSize: '0.9rem' };
const urlColStyle: React.CSSProperties = { color: '#ce9178', wordBreak: 'break-all' };
const previewThStyle: React.CSSProperties = { width: '48px', textAlign: 'center' };
const actionsThStyle: React.CSSProperties = { width: '80px', textAlign: 'center' };

const EditAssets: React.FC<EditAssetsProps> = ({
  items,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onSave
}) => {
  const confirm = useConfirm();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'all' | AssetType>('all');

  const counts = useMemo(() => {
    return {
      all: items.length,
      image: items.filter(a => a.type === 'image').length,
      spritesheet: items.filter(a => a.type === 'spritesheet').length,
      bitmapFont: items.filter(a => a.type === 'bitmapFont').length,
      audio: items.filter(a => a.type === 'audio').length,
    };
  }, [items]);

  const filteredItemsWithIndex = useMemo(() => {
    return items
      .map((item, originalIndex) => ({ item, originalIndex }))
      .filter(({ item }) => {
        if (selectedTypeFilter !== 'all' && item.type !== selectedTypeFilter) {
          return false;
        }
        if (!searchTerm.trim()) return true;

        const term = searchTerm.toLowerCase();
        const matchesKey = item.key.toLowerCase().includes(term);
        let matchesUrl = false;
        if (item.type === 'image' || item.type === 'spritesheet' || item.type === 'audio') {
          const urlStr = Array.isArray(item.url) ? item.url.join(' ') : (item.url || '');
          matchesUrl = urlStr.toLowerCase().includes(term);
        } else if (item.type === 'bitmapFont') {
          matchesUrl = (item.textureUrl || '').toLowerCase().includes(term) || (item.atlasUrl || '').toLowerCase().includes(term);
        }
        return matchesKey || matchesUrl;
      });
  }, [items, selectedTypeFilter, searchTerm]);

  const renderTypeBadge = (type: AssetType) => {
    switch (type) {
      case 'image':
        return <span className="asset-type-badge badge-image"><ImageIcon size={12} /> Image</span>;
      case 'spritesheet':
        return <span className="asset-type-badge badge-spritesheet"><Layers size={12} /> Spritesheet</span>;
      case 'bitmapFont':
        return <span className="asset-type-badge badge-bitmapFont"><Type size={12} /> Bitmap Font</span>;
      case 'audio':
        return <span className="asset-type-badge badge-audio"><Volume2 size={12} /> Audio</span>;
    }
  };

  const renderDetails = (asset: AssetDefinition) => {
    switch (asset.type) {
      case 'image':
        return <span style={urlColStyle}>{Array.isArray(asset.url) ? asset.url.join(', ') : asset.url}</span>;
      case 'spritesheet':
        return (
          <div>
            <span style={urlColStyle}>{Array.isArray(asset.url) ? asset.url.join(', ') : asset.url}</span>
            <span className="asset-dimensions-tag">{asset.width} &times; {asset.height} px</span>
          </div>
        );
      case 'bitmapFont':
        return (
          <div className="asset-detail-subtext">
            <div>Texture: <span style={urlColStyle}>{asset.textureUrl}</span></div>
            <div>Atlas: <span style={urlColStyle}>{asset.atlasUrl}</span></div>
          </div>
        );
      case 'audio':
        return <span style={urlColStyle}>{Array.isArray(asset.url) ? asset.url.join(', ') : asset.url}</span>;
    }
  };

  return (
    <div className="main-area">
      <div className="toolbar">
        <button type="button" onClick={onSave}><Save size={16} /> Save Assets</button>
        <button type="button" onClick={onAddItem}><Plus size={16} /> Add Asset</button>
      </div>

      <h2>Assets</h2>
      <p style={subDescStyle}>
        External game assets loaded into the Phaser engine cache backed by <code>assets.json</code>.
      </p>

      <div className="info-box">
        <h4>Asset Types & Engine Preloader:</h4>
        <ul>
          <li><strong>Image:</strong> Static textures/images referenced relative to <code>res/</code> (e.g. <code>dialogBack.png</code>, <code>title.png</code>)</li>
          <li><strong>Spritesheet:</strong> Multi-frame sheets with custom frame dimensions in <code>res/</code> (e.g. <code>player.png</code>, <code>16&times;16 px</code>)</li>
          <li><strong>Bitmap Font:</strong> Custom fonts with image texture and atlas descriptor in <code>res/</code> (e.g. <code>font.png</code>, <code>font.fnt</code>)</li>
          <li><strong>Audio:</strong> Sound effects and music tracks in <code>res/</code> (e.g. <code>lute.ogg</code>, <code>harpsichord.ogg</code>)</li>
        </ul>
      </div>

      {/* Filter and Search Bar */}
      <div className="filter-bar">
        <div className="search-input-wrapper">
          <Search size={14} className="search-input-icon" />
          <input 
            type="text"
            className="search-input"
            placeholder="Search assets by key or filename..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="type-filter-group">
          <button 
            type="button"
            className={`type-filter-btn ${selectedTypeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedTypeFilter('all')}
          >
            All <span className="type-filter-count">{counts.all}</span>
          </button>
          <button 
            type="button"
            className={`type-filter-btn ${selectedTypeFilter === 'image' ? 'active' : ''}`}
            onClick={() => setSelectedTypeFilter('image')}
          >
            <ImageIcon size={12} /> Images <span className="type-filter-count">{counts.image}</span>
          </button>
          <button 
            type="button"
            className={`type-filter-btn ${selectedTypeFilter === 'spritesheet' ? 'active' : ''}`}
            onClick={() => setSelectedTypeFilter('spritesheet')}
          >
            <Layers size={12} /> Spritesheets <span className="type-filter-count">{counts.spritesheet}</span>
          </button>
          <button 
            type="button"
            className={`type-filter-btn ${selectedTypeFilter === 'bitmapFont' ? 'active' : ''}`}
            onClick={() => setSelectedTypeFilter('bitmapFont')}
          >
            <Type size={12} /> Fonts <span className="type-filter-count">{counts.bitmapFont}</span>
          </button>
          <button 
            type="button"
            className={`type-filter-btn ${selectedTypeFilter === 'audio' ? 'active' : ''}`}
            onClick={() => setSelectedTypeFilter('audio')}
          >
            <Volume2 size={12} /> Audio <span className="type-filter-count">{counts.audio}</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="entity-list">
        <table>
          <thead>
            <tr>
              <th style={previewThStyle}>Preview</th>
              <th>Key</th>
              <th>Type</th>
              <th>File / Parameters</th>
              <th style={actionsThStyle}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredItemsWithIndex.map(({ item, originalIndex }) => (
              <tr key={originalIndex} onClick={() => onEditItem(item, originalIndex)}>
                <td style={previewThStyle}>
                  <AssetPreview asset={item} size={36} />
                </td>
                <td style={keyColStyle}>{item.key}</td>
                <td>{renderTypeBadge(item.type)}</td>
                <td>{renderDetails(item)}</td>
                <td style={actionsThStyle}>
                  <div style={actionRowStyle}>
                    <button 
                      type="button"
                      style={editBtnStyle}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditItem(item, originalIndex);
                      }} 
                      title="Edit"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button 
                      type="button"
                      className="delete-btn" 
                      style={deleteBtnStyle}
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (await confirm(`Are you sure you want to delete asset "${item.key}"?`)) {
                          onDeleteItem(originalIndex);
                        }
                      }}
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredItemsWithIndex.length === 0 && (
          <div className="empty-state">
            <BookOpen size={48} className="empty-state-icon" />
            <p>
              {items.length === 0 
                ? 'No assets defined yet. Click "Add Asset" to register game assets.' 
                : 'No assets match your search or filter criteria.'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default EditAssets
