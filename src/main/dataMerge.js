/**
 * Cascade merge for scenario.json, the one file the runtime still provides a real base
 * layer for (default config, starting state). A project's data/scenario.json overlays
 * it; anything the project doesn't mention is inherited from the runtime's defaults.
 */
import fs from 'fs'

// Fields that identify an entry inside a list, in order of preference.
const IDENTITY_FIELDS = ['id', 'key', 'name']

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** The identity field shared by every entry of both lists, or null if there is none. */
function findIdentityField(baseList, overlayList) {
    const all = baseList.concat(overlayList)
    if (all.length === 0) return null
    return IDENTITY_FIELDS.find(field =>
        all.every(entry => isPlainObject(entry) && typeof entry[field] === 'string')
    ) || null
}

/**
 * Merges two lists of entries by identity. Base entries keep their order, replaced in
 * place when the overlay defines the same id; overlay-only entries follow in overlay order.
 */
function mergeListById(baseList, overlayList, field) {
    const overlayById = new Map(overlayList.map(entry => [entry[field], entry]))
    const result = baseList.map(entry => overlayById.has(entry[field]) ? overlayById.get(entry[field]) : entry)
    const baseIds = new Set(baseList.map(entry => entry[field]))
    overlayList.forEach(entry => {
        if (!baseIds.has(entry[field])) result.push(entry)
    })
    return result
}

/**
 * Generic merge: objects merge key by key (recursively), lists of identified entries merge
 * by identity, and anything else (scalars, plain lists) is replaced by the overlay.
 */
function mergeValues(base, overlay) {
    if (overlay === undefined) return base
    if (base === undefined) return overlay
    if (isPlainObject(base) && isPlainObject(overlay)) {
        const result = { ...base }
        Object.keys(overlay).forEach(key => {
            result[key] = mergeValues(base[key], overlay[key])
        })
        return result
    }
    if (Array.isArray(base) && Array.isArray(overlay)) {
        const field = findIdentityField(base, overlay)
        return field ? mergeListById(base, overlay, field) : overlay
    }
    return overlay
}

/** Merges scenario.json's runtime contents with the project's. */
function mergeDataFile(base, overlay) {
    if (base === undefined) return overlay
    if (overlay === undefined) return base
    return mergeValues(base, overlay)
}

function readJsonIfExists(filePath) {
    if (!fs.existsSync(filePath)) return undefined
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

export { mergeDataFile, mergeValues, readJsonIfExists }
