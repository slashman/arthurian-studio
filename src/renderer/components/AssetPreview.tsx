import React, { useState, useEffect } from 'react'
import { Image as ImageIcon, Layers, Type, Volume2 } from 'lucide-react'
import { AssetDefinition, AssetsContainer } from '../types/AssetEntityTypes'
import { ProjectData } from '../types/GeneralEntityTypes'
import { useProject } from '../ProjectContext'

export const getAssetMediaUrl = (projectFilePath: string | undefined, relativePath: string | string[] | undefined): string => {
  if (!projectFilePath || !relativePath) return '';
  const rawPath = Array.isArray(relativePath) ? (relativePath[0] || '') : relativePath;
  if (!rawPath || typeof rawPath !== 'string') return '';
  
  const lastSlash = Math.max(projectFilePath.lastIndexOf('/'), projectFilePath.lastIndexOf('\\'));
  const projectDir = projectFilePath.substring(0, lastSlash);
  
  // Clean path: strip leading ./, /, or res/ or assets/ prefix if present
  let cleanPath = rawPath.replace(/^[./\\]+/, '');
  if (cleanPath.toLowerCase().startsWith('res/') || cleanPath.toLowerCase().startsWith('res\\')) {
    cleanPath = cleanPath.substring(4);
  } else if (cleanPath.toLowerCase().startsWith('assets/') || cleanPath.toLowerCase().startsWith('assets\\')) {
    cleanPath = cleanPath.substring(7);
  }
  
  const separator = projectDir.includes('/') ? '/' : '\\';
  const fullPath = `${projectDir}${separator}res${separator}${cleanPath}`;
  return `media:///${fullPath.replace(/\\/g, '/')}`;
};

/**
 * The asset with this key as the game will load it: the project's own entry wins,
 * otherwise the runtime's (the cascade base layer).
 */
export const getMergedAsset = (projectData: ProjectData | null | undefined, key: string): AssetDefinition | null => {
  if (!projectData) return null;
  const own = (projectData.data.assets || []).find(a => a.key === key);
  if (own) return own;
  const runtimeAssets = (projectData.runtimeData?.['assets.json'] as AssetsContainer | undefined)?.assets || [];
  return runtimeAssets.find(a => a.key === key) || null;
};

interface AssetPreviewProps {
  asset: AssetDefinition;
  size?: number;
}

const AssetPreview: React.FC<AssetPreviewProps> = ({ asset, size = 40 }) => {
  const { projectData } = useProject();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [asset]);

  const containerStyle: React.CSSProperties = {
    width: size,
    height: size,
  };

  if (asset.type === 'image' || asset.type === 'spritesheet') {
    const mediaUrl = getAssetMediaUrl(projectData?.filePath, asset.url);
    if (mediaUrl && !imgError) {
      return (
        <div className="asset-preview-container" style={containerStyle}>
          <img 
            src={mediaUrl} 
            alt={asset.key}
            className="asset-preview-img"
            onError={() => setImgError(true)}
          />
        </div>
      );
    }
    return (
      <div className="asset-preview-container" style={containerStyle}>
        {asset.type === 'image' ? (
          <ImageIcon size={size * 0.45} color="#4ec9b0" />
        ) : (
          <Layers size={size * 0.45} color="#c586c0" />
        )}
      </div>
    );
  }

  if (asset.type === 'bitmapFont') {
    const mediaUrl = getAssetMediaUrl(projectData?.filePath, asset.textureUrl);
    if (mediaUrl && !imgError) {
      return (
        <div className="asset-preview-container" style={containerStyle}>
          <img 
            src={mediaUrl} 
            alt={asset.key}
            className="asset-preview-img"
            onError={() => setImgError(true)}
          />
        </div>
      );
    }
    return (
      <div className="asset-preview-container" style={containerStyle}>
        <Type size={size * 0.45} color="#dcdcaa" />
      </div>
    );
  }

  if (asset.type === 'audio') {
    return (
      <div className="asset-preview-container" style={containerStyle}>
        <Volume2 size={size * 0.45} color="#4fc1ff" />
      </div>
    );
  }

  return (
    <div className="asset-preview-container" style={containerStyle}>
      <ImageIcon size={size * 0.45} color="#666" />
    </div>
  );
};

export default AssetPreview;
