import { useState, useCallback } from 'react'
import { MapObject } from '../components/EditMapObjectModal'
import { ScenarioPosition } from '../types/ScenarioEntityTypes'

export type MapAction =
    | { type: 'DRAW_TILE', lIdx: number, tIdx: number, oldGid: number, newGid: number }
    | { type: 'MULTI_DRAW_TILE', actions: { lIdx: number, tIdx: number, oldGid: number, newGid: number }[] }
    | { type: 'CREATE_OBJECT', lIdx: number, object: MapObject }
    | { type: 'UPDATE_OBJECT', lIdx: number, oldObject: MapObject, newObject: MapObject }
    | { type: 'DELETE_OBJECT', lIdx: number, object: MapObject }
    | { type: 'ADD_FLOOR', layers: any[] }
    | { type: 'DELETE_FLOOR', layers: any[] }
    // Not a change to the map: whoever performs, undoes or redoes it has to update the scenario
    | { type: 'SET_PLAYER_START', oldPosition?: ScenarioPosition, newPosition: ScenarioPosition };

export const useMapHistory = (initialMapData: any) => {
    const [mapData, _setMapData] = useState<any>(initialMapData);
    const [undoStack, setUndoStack] = useState<MapAction[]>([]);
    const [redoStack, setRedoStack] = useState<MapAction[]>([]);

    const setMapData = useCallback((data: any, clearHistory = false) => {
        _setMapData(data);
        if (clearHistory) {
            setUndoStack([]);
            setRedoStack([]);
        }
    }, []);

    const applyAction = (data: any, action: MapAction, isUndo: boolean) => {
        if (!data || action.type === 'SET_PLAYER_START') return data;
        const newData = { ...data, layers: [...data.layers] };

        if (action.type === 'MULTI_DRAW_TILE') {
            action.actions.forEach(subAction => {
                const { lIdx, tIdx, oldGid, newGid } = subAction;
                const gid = isUndo ? oldGid : newGid;
                const layer = { ...newData.layers[lIdx] };
                newData.layers[lIdx] = layer;

                // Data is now assumed to be a Uint32Array or similar raw format in memory
                if (layer.data instanceof Uint32Array) {
                    layer.data[tIdx] = gid;
                } else {
                    const layerData = [...layer.data];
                    layerData[tIdx] = gid;
                    layer.data = layerData;
                }
            });
            return newData;
        }

        if (action.type === 'ADD_FLOOR') {
            newData.layers = isUndo
                ? newData.layers.slice(0, newData.layers.length - action.layers.length)
                : [...newData.layers, ...action.layers];
            return newData;
        }

        if (action.type === 'DELETE_FLOOR') {
            newData.layers = isUndo
                ? [...newData.layers, ...action.layers]
                : newData.layers.slice(0, newData.layers.length - action.layers.length);
            return newData;
        }

        const { lIdx, type } = action;
        const layer = { ...newData.layers[lIdx] };
        newData.layers[lIdx] = layer;

        switch (type) {
            case 'DRAW_TILE': {
                const { tIdx, oldGid, newGid } = action;
                const gid = isUndo ? oldGid : newGid;
                
                if (layer.data instanceof Uint32Array) {
                    layer.data[tIdx] = gid;
                } else {
                    const layerData = [...layer.data];
                    layerData[tIdx] = gid;
                    layer.data = layerData;
                }
                break;
            }
            case 'CREATE_OBJECT': {
                const { object } = action;
                const objects = [...(layer.objects || [])];
                if (isUndo) {
                    const idx = objects.findIndex(o => o.id === object.id);
                    if (idx !== -1) objects.splice(idx, 1);
                } else {
                    objects.push(object);
                }
                layer.objects = objects;
                break;
            }
            case 'UPDATE_OBJECT': {
                const { oldObject, newObject } = action;
                const objects = [...(layer.objects || [])];
                const target = isUndo ? oldObject : newObject;
                const idx = objects.findIndex(o => o.id === target.id);
                if (idx !== -1) {
                    objects[idx] = target;
                }
                layer.objects = objects;
                break;
            }
            case 'DELETE_OBJECT': {
                const { object } = action;
                const objects = [...(layer.objects || [])];
                if (isUndo) {
                    objects.push(object);
                } else {
                    const idx = objects.findIndex(o => o.id === object.id);
                    if (idx !== -1) objects.splice(idx, 1);
                }
                layer.objects = objects;
                break;
            }
        }

        return newData;
    };

    const performAction = useCallback((action: MapAction) => {
        _setMapData((current: any) => applyAction(current, action, false));
        setUndoStack(prev => [...prev, action]);
        setRedoStack([]);
    }, []);

    /** Returns the action undone, if any. */
    const undo = useCallback((): MapAction | undefined => {
        if (undoStack.length === 0) return;
        const action = undoStack[undoStack.length - 1];
        setUndoStack(prev => prev.slice(0, -1));
        setRedoStack(prev => [...prev, action]);
        _setMapData((current: any) => applyAction(current, action, true));
        return action;
    }, [undoStack]);

    /** Returns the action redone, if any. */
    const redo = useCallback((): MapAction | undefined => {
        if (redoStack.length === 0) return;
        const action = redoStack[redoStack.length - 1];
        setRedoStack(prev => prev.slice(0, -1));
        setUndoStack(prev => [...prev, action]);
        _setMapData((current: any) => applyAction(current, action, false));
        return action;
    }, [redoStack]);

    return { 
        mapData, 
        setMapData, 
        performAction,
        undo, 
        redo, 
        canUndo: undoStack.length > 0, 
        canRedo: redoStack.length > 0,
        /** The action that led to the current state of the map, or null if there are none to undo. */
        lastAction: undoStack.filter(action => action.type !== 'SET_PLAYER_START').pop() || null
    };
};
