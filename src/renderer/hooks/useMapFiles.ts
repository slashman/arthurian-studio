import { useCallback, useEffect, useState } from 'react'
import { useProject } from '../ProjectContext'
import mapStructure from '../mapStructure.json'
import { getFloorPrefix } from '../mapFloors'

/** The project's map files (the .json files in maps/), and ways to add new ones. */
export const useMapFiles = () => {
    const { projectData } = useProject();
    const [mapFiles, setMapFiles] = useState<string[] | null>(null); // null until loaded

    const filePath = projectData?.filePath || '';
    const projectDir = filePath.substring(0, Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')));
    const isSlash = projectDir.includes('/');
    const mapsDir = projectDir + (isSlash ? '/maps' : '\\maps');
    const getMapPath = (filename: string) => mapsDir + (isSlash ? '/' : '\\') + filename;

    const refresh = useCallback(async (): Promise<string[]> => {
        let files: string[] = [];
        try {
            files = await window.electron.listFiles(mapsDir) || [];
        } catch (e) {
            console.error('Error listing map files:', e);
        }
        const jsonFiles = files
            .filter((f: string) => f.toLowerCase().endsWith('.json'))
            .sort((a: string, b: string) => a.localeCompare(b));
        setMapFiles(jsonFiles);
        return jsonFiles;
    }, [mapsDir]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    /** Writes a new, empty map file. Throws if it can't, or if the name is already in use. */
    const createMap = async (filename: string, floors: number) => {
        if (await window.electron.loadFile(getMapPath(filename)) !== null) {
            throw new Error(`A map file named "${filename}" already exists. Please choose another name.`);
        }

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
            const prefix = getFloorPrefix(f);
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

        if (!await window.electron.saveData(getMapPath(filename), newMap)) {
            throw new Error(`Could not write ${filename}`);
        }
        await refresh();
    };

    /** Copies a map file under the first free "<name>-<n>.json" and returns the new filename. */
    const cloneMap = async (filename: string): Promise<string> => {
        const content = await window.electron.loadFile(getMapPath(filename));
        if (!content) throw new Error(`Could not read ${filename}`);

        // Compared in lower case, as file names are case-insensitive on Windows and macOS.
        const taken = new Set((await refresh()).map(f => f.toLowerCase()));
        const base = filename.replace(/\.json$/i, '');
        let n = 2;
        while (taken.has(`${base}-${n}.json`.toLowerCase())) n++;
        const cloneName = `${base}-${n}.json`;

        if (!await window.electron.saveData(getMapPath(cloneName), JSON.parse(content))) {
            throw new Error(`Could not write ${cloneName}`);
        }
        await refresh();
        return cloneName;
    };

    return { mapFiles, createMap, cloneMap };
};
