/**
 * Cascade merge of scenario data files.
 *
 * The runtime's scenario/*.json files are the base layer; a project's data/*.json
 * files overlay them. Entries are matched by identity and the project wins, replacing
 * the whole entry. Anything the project doesn't mention is inherited from the runtime.
 */
import fs from 'fs'
import path from 'path'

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

/**
 * appearances.json groups entries by tileset: [{ tileset, mobs: [...], items: [...] }].
 * Groups have no id of their own, so entries are flattened, merged by (kind, id), and
 * regrouped by tileset preserving first-seen order.
 */
function mergeAppearances(base, overlay) {
    const flatten = groups => {
        const entries = []
        groups.forEach(group => {
            ['mobs', 'items'].forEach(kind => {
                (group[kind] || []).forEach(entry => {
                    entries.push({ uid: `${kind}:${entry.id}`, kind, tileset: group.tileset, entry })
                })
            })
        })
        return entries
    }
    const merged = mergeListById(flatten(base), flatten(overlay), 'uid')
    const groups = []
    const groupByTileset = new Map()
    merged.forEach(({ kind, tileset, entry }) => {
        let group = groupByTileset.get(tileset)
        if (!group) {
            group = { tileset }
            groupByTileset.set(tileset, group)
            groups.push(group)
        }
        if (!group[kind]) group[kind] = []
        group[kind].push(entry)
    })
    return groups
}

/** Merges one data file's runtime contents with the project's, by file name. */
function mergeDataFile(fileName, base, overlay) {
    if (base === undefined) return overlay
    if (overlay === undefined) return base
    if (fileName === 'appearances.json' && Array.isArray(base) && Array.isArray(overlay)) {
        return mergeAppearances(base, overlay)
    }
    return mergeValues(base, overlay)
}

function readJsonIfExists(filePath) {
    if (!fs.existsSync(filePath)) return undefined
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

/** Reads every top-level *.json file in a directory into { fileName: data }. */
function readJsonDir(dir) {
    const result = {}
    if (!fs.existsSync(dir)) return result
    fs.readdirSync(dir)
        .filter(name => name.toLowerCase().endsWith('.json'))
        .forEach(name => {
            const full = path.join(dir, name)
            if (fs.statSync(full).isFile()) result[name] = JSON.parse(fs.readFileSync(full, 'utf8'))
        })
    return result
}

export { mergeDataFile, mergeValues, mergeAppearances, readJsonIfExists, readJsonDir }
