import { getAssetByKey, getAssetMediaUrl } from './components/AssetPreview'
import { repairFloorLayerNames } from './mapFloors'
import { SPECIAL_TILESETS } from './types/AssetEntityTypes'
import { ProjectData } from './types/GeneralEntityTypes'

export interface LoadedMap {
    /** The Tiled map, with the data of its tile layers decoded into Uint32Arrays. */
    mapData: any;
    /** Image URLs by tileset name. */
    tilesetPaths: Record<string, string>;
}

const loadImage = (src: string) => new Promise<HTMLImageElement | null>(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
});

const getProjectDir = (projectData: ProjectData) => {
    const lastSlash = Math.max(projectData.filePath.lastIndexOf('/'), projectData.filePath.lastIndexOf('\\'));
    return projectData.filePath.substring(0, lastSlash);
};

const getMapsDir = (projectData: ProjectData) => {
    const projectDir = getProjectDir(projectData);
    return projectDir + (projectDir.includes('/') ? '/maps' : '\\maps');
};

export const getMapPath = (projectData: ProjectData, filename: string) => {
    const mapsDir = getMapsDir(projectData);
    return mapsDir + (mapsDir.includes('/') ? '/' : '\\') + filename;
};

/** Reads a map file of the project, ready to be drawn and edited. Throws if it can't. */
export const loadMapFile = async (projectData: ProjectData, filename: string): Promise<LoadedMap> => {
    const projectDir = getProjectDir(projectData);
    const mapsDir = getMapsDir(projectData);
    const mapPath = getMapPath(projectData, filename);

    const content = await window.electron.loadFile(mapPath);
    if (!content) throw new Error(`Could not find map file: ${mapPath}`);

    const json = JSON.parse(content);
    repairFloorLayerNames(json.layers);

    // PRE-DECODE all tile layers into Uint32Array
    json.layers.forEach((layer: any) => {
        if (layer.type === 'tilelayer') {
            if (layer.encoding === 'base64') {
                const binaryString = window.atob(layer.data);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }
                layer.data = new Uint32Array(bytes.buffer);
            } else if (Array.isArray(layer.data)) {
                layer.data = new Uint32Array(layer.data);
            }
        }
    });

    // Resolve tileset paths
    const paths: Record<string, string> = {};
    for (const ts of json.tilesets) {
        const imgPathRelative = ts.image;
        let fullImgPath = mapsDir + (mapsDir.includes('/') ? '/' : '\\') + imgPathRelative;
        
        // Check if file exists at original path, if not try project res folder
        const fileExists = await window.electron.loadFile(fullImgPath).then(c => !!c).catch(() => false);
        
        if (!fileExists) {
            const imgFilename = imgPathRelative.split(/[/\\]/).pop();
            const resPath = projectDir + (projectDir.includes('/') ? '/res/' : '\\res\\') + imgFilename;
            const resExists = await window.electron.loadFile(resPath).then(c => !!c).catch(() => false);
            if (resExists) {
                fullImgPath = resPath;
            }
        }
        
        paths[ts.name] = `media:///${fullImgPath.replace(/\\/g, '/')}`;
    }

    // The runtime binds the map's "terrain" and "items" tilesets to the assets with the
    // same keys and ignores the images the map file names, so the editor draws from them too.
    for (const name of SPECIAL_TILESETS) {
        const ts = json.tilesets.find((t: any) => t.name === name);
        const asset = getAssetByKey(projectData, name);
        if (!ts || !asset || asset.type !== 'spritesheet') continue;
        const url = getAssetMediaUrl(projectData.filePath, asset.url);
        const img = await loadImage(url);
        if (!img) {
            console.warn(`Could not load the "${name}" asset image: ${asset.url}`);
            continue;
        }
        paths[name] = url;
        // Keep the embedded tileset's geometry in step with the asset's image.
        const tw = asset.width || ts.tilewidth;
        const th = asset.height || ts.tileheight;
        const columns = Math.floor(img.naturalWidth / tw);
        const rows = Math.floor(img.naturalHeight / th);
        Object.assign(ts, {
            tilewidth: tw,
            tileheight: th,
            imagewidth: img.naturalWidth,
            imageheight: img.naturalHeight,
            columns,
            tilecount: columns * rows
        });
        const nextTs = json.tilesets
            .filter((t: any) => t.firstgid > ts.firstgid)
            .sort((a: any, b: any) => a.firstgid - b.firstgid)[0];
        if (nextTs && ts.firstgid + ts.tilecount > nextTs.firstgid) {
            console.warn(`The "${name}" asset has ${ts.tilecount} tiles, which overlaps the "${nextTs.name}" tileset's gids.`);
        }
    }

    return { mapData: json, tilesetPaths: paths };
};
