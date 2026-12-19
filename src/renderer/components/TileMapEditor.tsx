import React, { useEffect, useMemo, useState, useRef } from 'react'
import { Save, Undo, Redo, BoxSelect, Sparkles, Stamp, Pencil, PaintBucket, Eraser } from 'lucide-react'
import { useProject } from '../ProjectContext'
import { useAlert } from '../AlertContext'
import { ScenarioConfig, ScenarioMap, ScenarioPosition } from '../types/ScenarioEntityTypes'
import { MapAction, useMapHistory } from '../hooks/useMapHistory'
import MapLayerSidebar from './MapLayerSidebar'
import CreateChunkModal from './CreateChunkModal'
import MapView from './MapView'
import TilesetPicker from './TilesetPicker'
import { MAP_TOOLBAR_STYLES } from './mapToolbarStyles'
import { Neighbor } from './NeighborChunk'
import { SPECIAL_TILESETS } from '../types/AssetEntityTypes'
import EditMapObjectModal, { MapObject } from './EditMapObjectModal'
import mapObjectTypes from '../mapObjectTypes.json'
import mapStructure from '../mapStructure.json'
import { getArea, MapArea, pickRandom, selectFromMap, snapToStroke, TileSelection } from '../tileSelection'
import { MaskLayerName, Metatile, METATILES } from '../metatiles'
import MetatilePicker from './MetatilePicker'
import { getFloorPrefix } from '../mapFloors'
import { getMapPath, loadMapFile, LoadedMap } from '../loadMapFile'

/** Floor number a layer belongs to, from its "<n> - <name>" prefix (floor 1 is unprefixed). */
const getLayerFloor = (name: string) => {
    const match = (name || '').match(/^(\d+)\s/);
    return match ? parseInt(match[1], 10) : 1;
};

interface TileMapEditorProps {
  /** The chunk being edited. Its map file is what gets edited, so chunks sharing it change too. */
  chunk: ScenarioMap;
  /** All the chunks in the world, to show this one's neighbors. */
  maps: ScenarioMap[];
  worldConfig: ScenarioConfig;
  onOpenChunk: (x: number, y: number) => void;
  onCreateChunk: (x: number, y: number, filename: string) => void;
  playerStart?: ScenarioPosition;
  onSetPlayerStart: (position?: ScenarioPosition) => void;
}

/** Where the user is going: an existing chunk, or an empty position to create one in. */
interface LeaveTarget {
    x: number;
    y: number;
    chunk?: ScenarioMap;
}

const STYLES = {
    ...MAP_TOOLBAR_STYLES,
    container: { padding: 0, overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' } as React.CSSProperties,
    toolbarLeft: { ...MAP_TOOLBAR_STYLES.toolbarLeft, minWidth: 0 } as React.CSSProperties,
    // Takes the squeeze in narrow windows, so the buttons keep their size
    heading: { minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' } as React.CSSProperties,
    ellipsis: { overflow: 'hidden', textOverflow: 'ellipsis' } as React.CSSProperties,
    saveButton: { flexShrink: 0, whiteSpace: 'nowrap', marginLeft: '20px', display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 15px' } as React.CSSProperties,
    mainContent: { display: 'flex', flexGrow: 1, overflow: 'hidden' } as React.CSSProperties,
    sidebar: { width: '300px', display: 'flex', flexDirection: 'column', borderLeft: '1px solid #333' } as React.CSSProperties,
    layersSection: { flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } as React.CSSProperties,
    layersSectionCompact: { flex: '0 1 auto', maxHeight: '40%', minHeight: 0, display: 'flex', flexDirection: 'column' } as React.CSSProperties,
    paletteSection: { flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', borderTop: '1px solid #333' } as React.CSSProperties
};

const TileMapEditor: React.FC<TileMapEditorProps> = ({ chunk, maps, worldConfig, onOpenChunk, onCreateChunk, playerStart, onSetPlayerStart }) => {
  const { filename } = chunk;
  const { projectData } = useProject();
  const showAlert = useAlert();
  const { mapData, setMapData, performAction, undo: undoAction, redo: redoAction, canUndo, canRedo, lastAction } = useMapHistory(null);
  const [savedAction, setSavedAction] = useState<MapAction | null>(null); // lastAction as of the last save
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false); // loading the map of a neighbor to move to it
  const [leavingTo, setLeavingTo] = useState<LeaveTarget | null>(null); // asking about unsaved changes
  const [neighborMaps, setNeighborMaps] = useState<Record<string, LoadedMap | null>>({}); // by filename
  const [creatingAt, setCreatingAt] = useState<{ x: number, y: number } | null>(null);
  const openedFile = useRef<string | null>(null);
  const isMounted = useRef(true);
  const [saving, setSaving] = useState(false);
  const [tilesetPaths, setTilesetPaths] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [visibleLayers, setVisibleLayers] = useState<Record<number, boolean>>({});
  const [activeLayerIdx, setActiveLayerIdx] = useState<number>(0);
  const [selectedTiles, setSelectedTiles] = useState<TileSelection | null>(null);
  const [selectedArea, setSelectedArea] = useState<MapArea | null>(null); // Where in the map the tiles were selected
  const [activeTool, setActiveTool] = useState<'select' | 'stamp' | 'draw' | 'bucket' | 'delete' | 'special'>('stamp');
  const [activeMetatile, setActiveMetatile] = useState<Metatile>(METATILES[0]);
  const [zoom, setZoom] = useState(1);
  const [editingObject, setEditingObject] = useState<MapObject | null>(null);
  const [isNewObject, setIsNewObject] = useState(false);
  const strokeBuffer = useRef<{ lIdx: number, tIdx: number, oldGid: number, newGid: number }[] | null>(null);
  const lastProcessedPos = useRef<{ col: number, row: number } | null>(null);
  const strokeStart = useRef<{ col: number, row: number } | null>(null);
  const drawnCells = useRef(new Set<number>()); // Cells the draw tool has set in this stroke
  const isMouseDown = useRef(false);

  const getLayerCategory = (lIdx: number) => {
    if (!mapData) return null;
    const layerName = mapData.layers[lIdx].name;
    return mapObjectTypes.layerCategories.find(cat => layerName.includes(cat)) || null;
  };

  // The special stamp works on the floor of the active layer, whichever layer that is
  const activeFloor = getLayerFloor(mapData?.layers[activeLayerIdx]?.name);
  const getMaskLayerIdx = (name: MaskLayerName): number =>
    mapData ? mapData.layers.findIndex((l: any) => l.type === 'tilelayer' && l.name === getFloorPrefix(activeFloor) + name) : -1;
  const solidLayerIdx = getMaskLayerIdx('SolidTiles');
  const opaqueLayerIdx = getMaskLayerIdx('OpaqueTiles');
  const hasMaskLayers = solidLayerIdx !== -1 && opaqueLayerIdx !== -1;

  // Show what the special stamp places, as maps have their SolidTiles hidden
  useEffect(() => {
    if (activeTool !== 'special' || !hasMaskLayers) return;
    setVisibleLayers(prev => ({ ...prev, [solidLayerIdx]: true, [opaqueLayerIdx]: true }));
  }, [activeTool, hasMaskLayers, solidLayerIdx, opaqueLayerIdx, tilesetPaths]); // New paths come with each loaded map

  const applyLoadedMap = ({ mapData: json, tilesetPaths: paths }: LoadedMap) => {
    setMapData(json, true);
    setSavedAction(null);
    setSelectedArea(null);

    // Initialize visibility
    const visibility: Record<number, boolean> = {};
    json.layers.forEach((l: any, idx: number) => {
        visibility[idx] = l.visible !== false;
    });
    setVisibleLayers(visibility);

    // Default active layer to the first tilelayer found
    const firstTileLayerIdx = json.layers.findIndex((l: any) => l.type === 'tilelayer');
    if (firstTileLayerIdx !== -1) {
        setActiveLayerIdx(firstTileLayerIdx);
    }
    setTilesetPaths(paths);
  };

  useEffect(() => {
    if (openedFile.current === filename) {
        // Already loaded by openChunk
        openedFile.current = null;
        return;
    }

    const loadMap = async () => {
      if (!projectData || !filename) return;

      setLoading(true);
      setError(null);

      try {
        applyLoadedMap(await loadMapFile(projectData, filename));
      } catch (e) {
        console.error('Error loading map:', e);
        setError(`Error loading map: ${e instanceof Error ? e.message : String(e)}`);
      }
      setLoading(false);
    };

    loadMap();
    // Not on every change to the project, as adding a chunk must keep the unsaved changes to the map
  }, [filename, projectData?.filePath]);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const neighbors = useMemo<Neighbor[]>(() => maps
    .map(m => ({ chunk: m, dx: m.x - chunk.x, dy: m.y - chunk.y, isSameFile: m.filename === filename, map: neighborMaps[m.filename] }))
    .filter(({ chunk: m, dx, dy }) => m.filename && Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0)),
    [maps, chunk.x, chunk.y, filename, neighborMaps]);
  const emptyCells = [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => ({ x: chunk.x + dx, y: chunk.y + dy })))
    .filter(({ x, y }) => x >= 0 && x < worldConfig.chunksWidth && y >= 0 && y < worldConfig.chunksHeight)
    .filter(({ x, y }) => !maps.some(m => m.x === x && m.y === y && m.filename));
  const neighborFiles = [...new Set(neighbors.filter(n => !n.isSameFile).map(n => n.chunk.filename))];

  // Load the neighbors' maps, once the one to edit is there, and drop those no longer around
  useEffect(() => {
    if (loading || !projectData) return;
    let cancelled = false;
    setNeighborMaps(prev => Object.fromEntries(Object.entries(prev).filter(([file]) => neighborFiles.includes(file))));
    neighborFiles.filter(file => !neighborMaps[file]).forEach(async file => {
        const map = await loadMapFile(projectData, file).catch(e => {
            console.error(`Error loading neighbor map ${file}:`, e);
            return null;
        });
        if (!cancelled) setNeighborMaps(prev => ({ ...prev, [file]: map }));
    });
    return () => { cancelled = true; };
  }, [neighborFiles.join('|'), loading, projectData?.filePath]);

  /** Returns whether the map was saved. */
  const handleSave = async (showSuccess = true) => {
    if (!projectData || !mapData) return false;
    const mapPath = getMapPath(projectData, filename);

    setSaving(true);
    try {
        // Clone and RE-ENCODE back to original format for saving
        const dataToSave = JSON.parse(JSON.stringify(mapData, (key, value) => {
            if (value instanceof Uint32Array) return Array.from(value);
            return value;
        }));

        dataToSave.layers.forEach((layer: any, idx: number) => {
            if (layer.type === 'tilelayer') {
                const sourceData = mapData.layers[idx].data;
                if (sourceData instanceof Uint32Array) {
                    if (layer.encoding === 'base64') {
                        const updatedBytes = new Uint8Array(sourceData.buffer);
                        let updatedBinary = '';
                        for (let i = 0; i < updatedBytes.length; i++) {
                            updatedBinary += String.fromCharCode(updatedBytes[i]);
                        }
                        layer.data = window.btoa(updatedBinary);
                    } else {
                        layer.data = Array.from(sourceData);
                    }
                }
            }
        });

        const success = await window.electron.saveData(mapPath, dataToSave);
        if (success) {
            setSavedAction(lastAction);
            if (showSuccess) showAlert('Map saved successfully!');
        } else {
            showAlert('Failed to save map.');
        }
        return success;
    } catch (e) {
        console.error('Error saving map:', e);
        showAlert(`Error saving map: ${e instanceof Error ? e.message : String(e)}`);
        return false;
    } finally {
        setSaving(false);
    }
  };

  /** Moves to a chunk, loading its map file if it isn't the one loaded already, or to discard its changes. */
  const openChunk = async (target: ScenarioMap, discardChanges: boolean) => {
    const isSameFile = target.filename === filename;
    if (!isSameFile || discardChanges) {
        // The current map stays on screen until the new one can replace it
        setOpening(true);
        try {
            const loaded = await loadMapFile(projectData!, target.filename);
            if (!isMounted.current) return;
            applyLoadedMap(loaded);
            if (!isSameFile) openedFile.current = target.filename;
            // The map just left is now a neighbor. With discarded changes, it's loaded again.
            if (!discardChanges) setNeighborMaps(prev => ({ ...prev, [filename]: { mapData, tilesetPaths } }));
        } catch (e) {
            console.error('Error loading map:', e);
            showAlert(`Error loading map: ${e instanceof Error ? e.message : String(e)}`);
            return;
        } finally {
            setOpening(false);
        }
    }
    onOpenChunk(target.x, target.y);
  };

  const hasUnsavedChanges = lastAction !== savedAction;

  const handleOpenNeighbor = ({ chunk: target, isSameFile }: Neighbor) => {
    if (saving || opening) return;
    // A neighbor using the same map file keeps the loaded map, along with any unsaved changes.
    if (hasUnsavedChanges && !isSameFile) setLeavingTo({ x: target.x, y: target.y, chunk: target });
    else openChunk(target, false);
  };

  const handleClickEmptyCell = (x: number, y: number) => {
    if (saving || opening) return;
    if (hasUnsavedChanges) setLeavingTo({ x, y });
    else setCreatingAt({ x, y });
  };

  /** Goes on with what the prompt about unsaved changes was holding. */
  const handleLeave = async ({ x, y, chunk: target }: LeaveTarget, save: boolean) => {
    const canLeave = !save || await handleSave(false);
    setLeavingTo(null);
    if (!canLeave) return;
    if (target) await openChunk(target, !save);
    else setCreatingAt({ x, y });
  };

  const handleCreateChunk = (x: number, y: number, newFilename: string) => {
    setCreatingAt(null);
    onCreateChunk(x, y, newFilename);
    // Any changes still unsaved are those the user chose not to save
    openChunk({ name: '', filename: newFilename, x, y }, hasUnsavedChanges);
  };

  const toggleLayer = (idx: number) => {
      setVisibleLayers(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleAddFloor = () => {
    if (!mapData) return;
    const { width, height } = mapData;
    const nextFloor = Math.max(1, ...mapData.layers.map((l: any) => getLayerFloor(l.name))) + 1;
    const prefix = getFloorPrefix(nextFloor);
    let nextLayerId = Math.max(0, ...mapData.layers.map((l: any) => l.id || 0)) + 1;

    const newLayers = mapStructure.layers.map((baseLayer: any) => {
        const layer: any = {
            id: nextLayerId++,
            name: `${prefix}${baseLayer.name}`,
            opacity: 1,
            type: baseLayer.type,
            visible: baseLayer.visible !== false,
            x: 0,
            y: 0
        };
        if (baseLayer.type === 'tilelayer') {
            layer.width = width;
            layer.height = height;
            layer.data = new Uint32Array(width * height);
        } else if (baseLayer.type === 'objectgroup') {
            layer.draworder = 'topdown';
            layer.objects = [];
        }
        return layer;
    });

    const insertedAt = mapData.layers.length;
    performAction({ type: 'ADD_FLOOR', layers: newLayers });

    setVisibleLayers(prev => {
        const next = { ...prev };
        newLayers.forEach((l: any, i: number) => { next[insertedAt + i] = l.visible; });
        return next;
    });
    const firstNewTileLayerOffset = newLayers.findIndex((l: any) => l.type === 'tilelayer');
    if (firstNewTileLayerOffset !== -1) setActiveLayerIdx(insertedAt + firstNewTileLayerOffset);
  };

  // Only the topmost floor can be deleted (enforced by the sidebar), so its layers are
  // always the trailing block of the array - the same assumption ADD_FLOOR relies on.
  const handleDeleteFloor = (floor: number) => {
    if (!mapData) return;
    const floorLayers = mapData.layers.filter((l: any) => getLayerFloor(l.name) === floor);
    if (floorLayers.length === 0) return;

    const removedFrom = mapData.layers.length - floorLayers.length;
    performAction({ type: 'DELETE_FLOOR', layers: floorLayers });

    setVisibleLayers(prev => {
        const next = { ...prev };
        for (let i = removedFrom; i < mapData.layers.length; i++) delete next[i];
        return next;
    });
    if (activeLayerIdx >= removedFrom) {
        const fallbackIdx = mapData.layers.findIndex((l: any) => l.type === 'tilelayer');
        setActiveLayerIdx(fallbackIdx !== -1 ? fallbackIdx : 0);
    }
  };

  const undo = () => {
    const action = undoAction();
    if (action?.type === 'SET_PLAYER_START') onSetPlayerStart(action.oldPosition);
  };

  const redo = () => {
    const action = redoAction();
    if (action?.type === 'SET_PLAYER_START') onSetPlayerStart(action.newPosition);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (opening || leavingTo || creatingAt) return;
      if (e.ctrlKey && e.key === 'z') {
        e.preventDefault();
        undo();
      } else if (e.ctrlKey && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, opening, leavingTo, creatingAt]);

  const handleMouseDown = () => {
    isMouseDown.current = true;
    strokeBuffer.current = [];
    drawnCells.current.clear();
  };

  const handleMouseUp = () => {
    isMouseDown.current = false;
    if (strokeBuffer.current && strokeBuffer.current.length > 0) {
      performAction({
        type: 'MULTI_DRAW_TILE',
        actions: [...strokeBuffer.current]
      });
    }
    if (activeTool === 'select' && strokeStart.current && lastProcessedPos.current) {
      setSelectedTiles(selectFromMap(mapData, mapData.layers[activeLayerIdx], getArea(strokeStart.current, lastProcessedPos.current)));
    }
    strokeBuffer.current = null;
    lastProcessedPos.current = null;
    strokeStart.current = null;
  };

  /** The selected tiles with their gids in this map, without those of tilesets it doesn't have. */
  const getSelectedGids = () => (selectedTiles?.tiles || []).flatMap(({ x, y, tilesetName, tileId }) => {
    const tileset = mapData.tilesets.find((ts: any) => ts.name === tilesetName);
    return tileset ? [{ x, y, gid: tileset.firstgid + tileId }] : [];
  });

  const handleBucketFill = (lIdx: number, tIdx: number) => {
    if (!mapData) return;
    const layer = mapData.layers[lIdx];
    if (layer.type !== 'tilelayer') return;

    const { width, height } = mapData;
    const targetGid = layer.data[tIdx];
    
    const gids = getSelectedGids();
    if (gids.length === 0) return;

    const actions: { lIdx: number, tIdx: number, oldGid: number, newGid: number }[] = [];
    const visited = new Set<number>();
    const queue = [tIdx];
    visited.add(tIdx);

    while (queue.length > 0) {
        const currIdx = queue.shift()!;
        const currGid = layer.data[currIdx];

        if (currGid === targetGid) {
            const newGid = pickRandom(gids).gid;
            if (newGid !== currGid) actions.push({ lIdx, tIdx: currIdx, oldGid: currGid, newGid });
            
            // Check neighbors (4-way)
            const x = currIdx % width;
            const y = Math.floor(currIdx / width);

            const neighbors = [
                { x: x + 1, y: y },
                { x: x - 1, y: y },
                { x: x, y: y + 1 },
                { x: x, y: y - 1 }
            ];

            for (const n of neighbors) {
                if (n.x >= 0 && n.x < width && n.y >= 0 && n.y < height) {
                    const nIdx = n.y * width + n.x;
                    if (!visited.has(nIdx)) {
                        visited.add(nIdx);
                        queue.push(nIdx);
                    }
                }
            }
        }
    }

    if (actions.length > 0) {
        performAction({
            type: 'MULTI_DRAW_TILE',
            actions
        });
    }
  };

  const handleCellClick = (lIdx: number, tIdx: number) => {
    if (!mapData) return;
    const layer = mapData.layers[lIdx];
    const { width, tilewidth, tileheight } = mapData;
    const col = tIdx % width;
    const row = Math.floor(tIdx / width);

    if (layer.type === 'objectgroup' && activeTool !== 'special') {
        // Only allow interaction on the initial mousedown or a single click, not during a drag movement
        if (isMouseDown.current && lastProcessedPos.current) return;

        const existingObj = (layer.objects || []).find((obj: any) => {
            const objCol = Math.floor(obj.x / tilewidth);
            const objRow = Math.floor(obj.y / tileheight) - 1; 
            return objCol === col && objRow === row;
        });

        if (existingObj) {
            setEditingObject(existingObj);
            setIsNewObject(false);
        } else {
            const gid = getSelectedGids()[0]?.gid || 0;

            const nextId = Math.max(0, ...mapData.layers.flatMap((l: any) => (l.objects || []).map((o: any) => o.id))) + 1;

            setEditingObject({
                id: nextId,
                name: '',
                type: '',
                x: col * tilewidth,
                y: (row + 1) * tileheight,
                width: tilewidth,
                height: tileheight,
                gid: gid,
                rotation: 0,
                visible: true,
                properties: {},
                propertytypes: {}
            });
            setIsNewObject(true);
        }

        if (isMouseDown.current) {
            lastProcessedPos.current = { col, row };
        }
    } else if (layer.type === 'tilelayer' || activeTool === 'special') {
        if (lIdx !== activeLayerIdx) return;

        if (activeTool === 'bucket') {
            // Once per click, or moving the mouse would keep filling with other random tiles
            if (strokeStart.current) return;
            strokeStart.current = { col, row };
            handleBucketFill(lIdx, tIdx);
            return;
        }

        if (activeTool === 'special' && activeMetatile.isPlayerStart) {
            // Also once per click, so that it's a single step to undo
            if (strokeStart.current) return;
            strokeStart.current = { col, row };
            placePlayerStart(col, row);
            return;
        }

        if (!strokeStart.current) strokeStart.current = { col, row };

        if (activeTool === 'select') {
            lastProcessedPos.current = { col, row };
            setSelectedArea(getArea(strokeStart.current, { col, row }));
            return;
        }

        // Continuous stamping interpolation
        if (isMouseDown.current && lastProcessedPos.current) {
            const x0 = lastProcessedPos.current.col;
            const y0 = lastProcessedPos.current.row;
            const x1 = col;
            const y1 = row;

            const dx = Math.abs(x1 - x0);
            const dy = Math.abs(y1 - y0);
            const sx = (x0 < x1) ? 1 : -1;
            const sy = (y0 < y1) ? 1 : -1;
            let err = dx - dy;

            let currX = x0;
            let currY = y0;

            while (true) {
                if (currX === x1 && currY === y1) break;
                const e2 = 2 * err;
                if (e2 > -dy) { err -= dy; currX += sx; }
                if (e2 < dx) { err += dx; currY += sy; }
                
                stampAt(lIdx, currX, currY);
            }
        }

        stampAt(lIdx, col, row);
        if (isMouseDown.current) {
            lastProcessedPos.current = { col, row };
        }
    }
  };

  /** Sets where the player starts, which is in the scenario and not in the map. There's no floor to set, it's always 1. */
  const placePlayerStart = (col: number, row: number) => {
    const { chunkSize } = worldConfig;
    if (activeFloor !== 1 || col >= chunkSize || row >= chunkSize) return;
    const position = { x: chunk.x * chunkSize + col, y: chunk.y * chunkSize + row };
    if (playerStart?.x === position.x && playerStart?.y === position.y) return;
    performAction({ type: 'SET_PLAYER_START', oldPosition: playerStart, newPosition: position });
    onSetPlayerStart(position);
  };

  /** Applies the stamp, draw, delete or special stamp tool at a position. The parts of a stamp outside the map are left out. */
  const stampAt = (lIdx: number, col: number, row: number) => {
    if (activeTool === 'delete') {
        setTile(lIdx, row * mapData.width + col, 0);
        return;
    }
    if (activeTool === 'special') {
        if (!hasMaskLayers) return;
        // Any tile would do. This is the first one of the terrain tileset, as 0 in the file means no tile.
        const terrain = mapData.tilesets.find((ts: any) => ts.name === 'terrain') || mapData.tilesets[0];
        const tIdx = row * mapData.width + col;
        setTile(solidLayerIdx, tIdx, activeMetatile.isSolid ? terrain.firstgid : 0);
        setTile(opaqueLayerIdx, tIdx, activeMetatile.isOpaque ? terrain.firstgid : 0);
        return;
    }
    if (!selectedTiles) return;

    if (activeTool === 'draw') {
        // Each cell gets its random tile once per stroke, however many times the mouse moves over it
        const tIdx = row * mapData.width + col;
        const gids = getSelectedGids();
        if (gids.length === 0 || drawnCells.current.has(tIdx)) return;
        drawnCells.current.add(tIdx);
        setTile(lIdx, tIdx, pickRandom(gids).gid);
        return;
    }

    const start = strokeStart.current || { col, row };
    const left = snapToStroke(col, start.col, selectedTiles.cols);
    const top = snapToStroke(row, start.row, selectedTiles.rows);
    getSelectedGids().forEach(({ x: tileX, y: tileY, gid }) => {
        const x = left + tileX;
        const y = top + tileY;
        if (x < 0 || x >= mapData.width || y < 0 || y >= mapData.height) return;
        setTile(lIdx, y * mapData.width + x, gid);
    });
  };

  const setTile = (lIdx: number, tIdx: number, newGid: number) => {
    const layer = mapData.layers[lIdx];
    if (layer.type !== 'tilelayer') return;

    // Also skips the tiles already set in this stroke, as it always sets a tile to the same value
    const oldGid = layer.data[tIdx];
    if (oldGid === newGid) return;

    const action = { lIdx, tIdx, oldGid, newGid };

    if (strokeBuffer.current) {
        strokeBuffer.current.push(action);
        
        // Direct mutation for immediate visual feedback (it's safe as we clone mapData shortly)
        layer.data[tIdx] = newGid;
        
        // Trigger a re-render
        setMapData({ ...mapData, layers: [...mapData.layers] });
    } else {
        performAction({
            type: 'DRAW_TILE',
            lIdx,
            tIdx,
            oldGid,
            newGid
        });
    }
  };

  const handleConfirmObject = (updated: MapObject) => {
    if (isNewObject) {
        performAction({
            type: 'CREATE_OBJECT',
            lIdx: activeLayerIdx,
            object: updated
        });
    } else {
        const oldObject = (mapData.layers[activeLayerIdx].objects || []).find((o: any) => o.id === updated.id);
        if (oldObject) {
            performAction({
                type: 'UPDATE_OBJECT',
                lIdx: activeLayerIdx,
                oldObject: { ...oldObject },
                newObject: updated
            });
        }
    }
    setEditingObject(null);
  };

  const handleDeleteObject = (id: number) => {
    const oldObject = (mapData.layers[activeLayerIdx].objects || []).find((o: any) => o.id === id);
    if (oldObject) {
        performAction({
            type: 'DELETE_OBJECT',
            lIdx: activeLayerIdx,
            object: { ...oldObject }
        });
    }
    setEditingObject(null);
  };

  if (loading) return <div className="main-area">Loading map {filename}...</div>;
  if (error) return <div className="main-area" style={{ color: '#ff4444' }}>{error}</div>;
  if (!mapData) return null;

  const { width, height, tilewidth, tileheight, layers, tilesets } = mapData;
  const sharedBy = maps.filter(m => m.filename === filename).length;
  const isTileLayerActive = layers[activeLayerIdx]?.type === 'tilelayer';
  const showsPalette = isTileLayerActive || activeTool === 'special';

  return (
    <div className="main-area" style={{ ...STYLES.container, pointerEvents: opening ? 'none' : undefined }}>
        <div style={STYLES.toolbar}>
            <div style={STYLES.toolbarLeft}>
                <div style={STYLES.heading}>
                    <h2 style={{ ...STYLES.title, ...STYLES.ellipsis }} title={filename}>Map Editor: {filename}</h2>
                    <div style={{ ...STYLES.subtitle, ...STYLES.ellipsis }}>
                        Chunk [{chunk.x}, {chunk.y}]{chunk.name && ` "${chunk.name}"`}
                        {sharedBy > 1 && ` - map file shared by ${sharedBy} chunks`}
                        {` - ${width}x${height} tiles (${tilewidth}x${tileheight})`}
                    </div>
                </div>
                <div style={STYLES.historyControls}>
                    <button
                        onClick={undo}
                        disabled={!canUndo}
                        title="Undo (Ctrl+Z)"
                        style={STYLES.historyButton(!canUndo)}
                    >
                        <Undo size={18} />
                    </button>
                    <button
                        onClick={redo}
                        disabled={!canRedo}
                        title="Redo (Ctrl+Y)"
                        style={STYLES.historyButton(!canRedo)}
                    >
                        <Redo size={18} />
                    </button>
                </div>

                <div style={STYLES.toolToggle}>
                    <button 
                        onClick={() => setActiveTool('select')}
                        title="Select Tool: drag over the map to select the tiles of the current layer"
                        style={STYLES.toolButton(activeTool === 'select')}
                    >
                        <BoxSelect size={18} />
                    </button>
                    <button 
                        onClick={() => setActiveTool('stamp')}
                        title="Stamp Tool: places all the selected tiles together"
                        style={STYLES.toolButton(activeTool === 'stamp')}
                    >
                        <Stamp size={18} />
                    </button>
                    <button 
                        onClick={() => setActiveTool('special')}
                        title="Special Stamp Tool: places walls, windows and air on the current floor, and the player's starting position"
                        style={STYLES.toolButton(activeTool === 'special')}
                    >
                        <Sparkles size={18} />
                    </button>
                    <button 
                        onClick={() => setActiveTool('draw')}
                        title="Draw Tool: places a random one of the selected tiles in each cell"
                        style={STYLES.toolButton(activeTool === 'draw')}
                    >
                        <Pencil size={18} />
                    </button>
                    <button 
                        onClick={() => setActiveTool('bucket')}
                        title="Bucket Fill Tool: fills with the selected tiles, at random if there are several"
                        style={STYLES.toolButton(activeTool === 'bucket')}
                    >
                        <PaintBucket size={18} />
                    </button>
                    <button 
                        onClick={() => setActiveTool('delete')}
                        title="Delete Tool"
                        style={STYLES.toolButton(activeTool === 'delete')}
                    >
                        <Eraser size={18} />
                    </button>
                </div>

                <div style={{ ...STYLES.toolToggle, marginLeft: '20px' }}>
                    {[1, 2, 3, 4].map(z => (
                        <button
                            key={z}
                            onClick={() => setZoom(z)}
                            title={`Zoom ${z}x`}
                            style={STYLES.zoomButton(zoom === z)}
                        >
                            {z}x
                        </button>
                    ))}
                </div>
                </div>

            <button 
                onClick={() => handleSave()} 
                disabled={saving}
                className="button-primary"
                style={STYLES.saveButton}
            >
                <Save size={16} />
                {saving ? 'Saving...' : 'Save Map'}
            </button>
        </div>
        
        <div style={STYLES.mainContent}>
            <MapView 
                chunk={chunk}
                neighbors={neighbors}
                onOpenNeighbor={handleOpenNeighbor}
                emptyCells={emptyCells}
                onClickEmptyCell={handleClickEmptyCell}
                mapData={mapData}
                tilesetPaths={tilesetPaths}
                visibleLayers={visibleLayers}
                activeLayerIdx={activeLayerIdx}
                zoom={zoom}
                stampSize={isTileLayerActive && activeTool === 'stamp' ? selectedTiles : null}
                isSelecting={isTileLayerActive && activeTool === 'select'}
                selectedArea={selectedArea}
                playerStart={playerStart}
                chunkSize={worldConfig.chunkSize}
                onCellClick={handleCellClick}
                onMouseDown={handleMouseDown}
                onMouseUp={handleMouseUp}
            />

            <div style={STYLES.sidebar}>
                <div style={showsPalette ? STYLES.layersSectionCompact : STYLES.layersSection}>
                    <MapLayerSidebar
                        layers={layers}
                        visibleLayers={visibleLayers}
                        activeLayerIdx={activeLayerIdx}
                        onToggleLayer={toggleLayer}
                        onSelectLayer={idx => {
                            setActiveLayerIdx(idx);
                            setSelectedArea(null); // It was about the other layer
                        }}
                        onAddFloor={handleAddFloor}
                        onDeleteFloor={handleDeleteFloor}
                    />
                </div>

                {/* Tiles are only painted on tile layers, so the palette shows only for one.
                    The special stamp has its own, and always the same layers to paint on. */}
                {activeTool === 'special' && (
                    <div style={STYLES.paletteSection}>
                        <MetatilePicker
                            selected={activeMetatile}
                            onSelect={setActiveMetatile}
                            floor={activeFloor}
                            hasMaskLayers={hasMaskLayers}
                        />
                    </div>
                )}
                {isTileLayerActive && activeTool !== 'special' && (
                    <div style={STYLES.paletteSection}>
                        <TilesetPicker 
                            tilesets={SPECIAL_TILESETS
                                .map(name => tilesets.find((ts: any) => ts.name === name))
                                .filter(Boolean)}
                            tilesetPaths={tilesetPaths}
                            mapTilesets={tilesets}
                            selection={selectedTiles}
                            onSelect={selection => {
                                setSelectedTiles(selection);
                                setSelectedArea(null);
                            }}
                        />
                    </div>
                )}
            </div>
        </div>

        {creatingAt && (
            <CreateChunkModal
                x={creatingAt.x}
                y={creatingAt.y}
                onCancel={() => setCreatingAt(null)}
                onConfirm={newFilename => handleCreateChunk(creatingAt.x, creatingAt.y, newFilename)}
            />
        )}

        {leavingTo && (
            <div className="modal-overlay" style={{ zIndex: 4000 }}>
                <div className="modal-content" style={{ width: '420px' }}>
                    <div className="modal-body">
                        Save changes to {filename} before {leavingTo.chunk ? 'opening the' : 'creating a'} chunk at {leavingTo.x},{leavingTo.y}?
                    </div>
                    <div className="modal-actions">
                        <button onClick={() => setLeavingTo(null)} disabled={saving} style={{ backgroundColor: '#444' }}>Cancel</button>
                        <button onClick={() => handleLeave(leavingTo, false)} disabled={saving} style={{ backgroundColor: '#444' }}>Don't Save</button>
                        <button onClick={() => handleLeave(leavingTo, true)} disabled={saving} autoFocus>Save</button>
                    </div>
                </div>
            </div>
        )}

        {editingObject && (
            <EditMapObjectModal 
                object={editingObject}
                tilesets={mapData.tilesets}
                isNew={isNewObject}
                layerCategory={getLayerCategory(activeLayerIdx)}
                onCancel={() => setEditingObject(null)}
                onConfirm={handleConfirmObject}
                onDelete={handleDeleteObject}
            />
        )}
    </div>
  )
}

export default TileMapEditor
