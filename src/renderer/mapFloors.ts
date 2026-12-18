import mapStructure from './mapStructure.json'

/** The prefix the runtime expects on a floor's layer names: none for floor 1, then "2 - ", "3 - "... */
export const getFloorPrefix = (floor: number) => floor > 1 ? `${floor} - ` : '';

const LAYER_NAMES = mapStructure.layers.map(layer => layer.name);

/**
 * Repairs maps created in ArthurianStudio 0.1.0, which named the layers of extra floors
 * like "2 Tiles 1" instead of the "2 - Tiles 1" the runtime looks for, so the game didn't
 * find those floors.
 */
export const repairFloorLayerNames = (layers: any[]) => {
    layers.forEach(layer => {
        const match = (layer.name || '').match(/^(\d+) (.+)$/);
        if (match && LAYER_NAMES.includes(match[2])) {
            layer.name = getFloorPrefix(parseInt(match[1], 10)) + match[2];
        }
    });
};
