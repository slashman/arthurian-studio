const path = require('path')
const fs = require('fs')

/**
 * The folder to create a project in, given the one the user picked. Projects can't share a
 * folder, as they would overwrite each other's data and maps: an empty (or new) folder is
 * used as it is, otherwise the project goes in a subfolder with its name.
 */
export function getNewProjectDir(pickedDir, name) {
    if (!name || /[<>:"/\\|?*]/.test(name) || /^\.+$/.test(name) || /[. ]$/.test(name)) {
        throw new Error(`"${name}" can't be used as a project filename.`)
    }
    if (isEmptyOrMissing(pickedDir)) return pickedDir

    const projectDir = path.join(pickedDir, name)
    if (!isEmptyOrMissing(projectDir)) {
        throw new Error(`"${projectDir}" already exists and is not empty. Please choose another filename or folder.`)
    }
    return projectDir
}

function isEmptyOrMissing(dir) {
    return !fs.existsSync(dir) || (fs.statSync(dir).isDirectory() && fs.readdirSync(dir).length === 0)
}
