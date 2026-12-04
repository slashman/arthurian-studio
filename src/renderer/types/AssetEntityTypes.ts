export type AssetType = 'image' | 'spritesheet' | 'bitmapFont' | 'audio';

export interface ImageAsset {
  key: string;
  type: 'image';
  url: string;
}

export interface SpritesheetAsset {
  key: string;
  type: 'spritesheet';
  url: string;
  width: number;
  height: number;
}

export interface BitmapFontAsset {
  key: string;
  type: 'bitmapFont';
  textureUrl: string;
  atlasUrl: string;
}

export interface AudioAsset {
  key: string;
  type: 'audio';
  url: string | string[];
}

export type AssetDefinition = ImageAsset | SpritesheetAsset | BitmapFontAsset | AudioAsset;

export interface AssetsContainer {
  assets: AssetDefinition[];
}

/**
 * Spritesheet asset keys the game draws map tiles from: the runtime binds the map's
 * tilesets with these names to the assets with the same keys (see loadTiledMap in the runtime).
 */
export const SPECIAL_TILESETS = ['terrain', 'items'];
