const { app, BrowserWindow, ipcMain, dialog, protocol, net: electronNet } = require('electron')
const path = require('path')
const fs = require('fs')
const { pathToFileURL } = require('url')
const { spawn } = require('child_process')
import { getFreePort, startStaticServer, stopStaticServer } from './staticServer'
import { createMenu } from './menu'
import { findNodeExecutable } from './findNodeExecutable'
import { mergeDataFile, readJsonIfExists } from './dataMerge'
import { getNewProjectDir } from './newProjectDir'

/**
 * Resolves the path to an asset (runtime, template, or dependency).
 * Handles the different layouts between development and production.
 */
function getAssetPath(relativePath) {
    if (app.isPackaged) {
        // 1. Check extraResources (runtimes, templates)
        const resourcePath = path.join(process.resourcesPath, relativePath)
        if (fs.existsSync(resourcePath)) return resourcePath

        // 2. Check asarUnpack (node_modules)
        const unpackedPath = path.join(process.resourcesPath, 'app.asar.unpacked', relativePath)
        if (fs.existsSync(unpackedPath)) return unpackedPath

        // 3. Fallback to ASAR internal path
        return path.join(app.getAppPath(), relativePath)
    }
    // In development, assets are at the project root
    return path.join(app.getAppPath(), relativePath)
}

function getRecentProjectsFile() {
    return path.join(app.getPath('userData'), 'recent-projects.json');
}

function getRecentProjects() {
    try {
        const filePath = getRecentProjectsFile();
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
    } catch (e) {
        console.error('Failed to read recent projects:', e);
    }
    return [];
}

function addRecentProject(filePath) {
    try {
        let recent = getRecentProjects();
        // Remove existing entry if it exists
        recent = recent.filter(p => p !== filePath);
        // Add to front
        recent.unshift(filePath);
        // Keep only top 10
        recent = recent.slice(0, 5);
        fs.writeFileSync(getRecentProjectsFile(), JSON.stringify(recent), 'utf8');
    } catch (e) {
        console.error('Failed to save recent project:', e);
    }
}

// Register protocol before app is ready
protocol.registerSchemesAsPrivileged([
  { scheme: 'media', privileges: { bypassCSP: true, standard: true, secure: true, supportFetchAPI: true } }
])

let runWindow = null

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: `Arthurian Studio v${app.getVersion()}`,
    icon: path.join(__dirname, '../../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  // DevTools for development builds only (the View menu that used to offer them is gone)
  if (!app.isPackaged) {
    win.webContents.on('before-input-event', (e, input) => {
      if (input.type === 'keyDown' && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) {
        win.webContents.toggleDevTools()
      }
    })
  }

  // Keep the versioned title; don't let index.html's <title> overwrite it
  win.on('page-title-updated', (e) => e.preventDefault())

  createMenu(win)
}

app.whenReady().then(() => {
  protocol.handle('media', (request) => {
    try {
        const url = new URL(request.url)
        let filePath = decodeURIComponent(url.pathname)
        if (process.platform === 'win32') {
            // Chromium turns media:///C:/folder into media://c/folder
            if (/^[a-zA-Z]$/.test(url.hostname)) {
                filePath = `${url.hostname}:${filePath}`
            } else if (/^\/[a-zA-Z]:/.test(filePath)) {
                filePath = filePath.slice(1)
            }
        } else {
            const hostname = decodeURIComponent(url.hostname)
            if (hostname) {
                filePath = '/' + hostname + filePath
            }
        }
        filePath = path.normalize(filePath)

        if (!fs.existsSync(filePath)) {
            return new Response('File Not Found', { status: 404 })
        }

        const fileUrl = pathToFileURL(filePath).toString()
        return electronNet.fetch(fileUrl)
    } catch (e) {
        return new Response('Internal Error', { status: 500 })
    }
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  app.quit()
})

ipcMain.handle('get-recent-projects', async () => {
    return getRecentProjects();
});

ipcMain.handle('get-templates', async () => {
    try {
        const templatesPath = getAssetPath('templates/templates.json')
        if (!fs.existsSync(templatesPath)) return { templates: [] }
        return JSON.parse(fs.readFileSync(templatesPath, 'utf8'))
    } catch (e) {
        return { templates: [] }
    }
})

ipcMain.handle('get-runtimes', async () => {
    try {
        const runtimesPath = getAssetPath('runtimes/runtimes.json')
        if (!fs.existsSync(runtimesPath)) return { runtimes: [] }
        return JSON.parse(fs.readFileSync(runtimesPath, 'utf8'))
    } catch (e) {
        return { runtimes: [] }
    }
})

ipcMain.handle('create-project', async (event, { name, templateDir, runtimeCode }) => {
    try {
        const { canceled, filePaths } = await dialog.showOpenDialog({
            properties: ['openDirectory', 'createDirectory'],
            title: 'Select where to create the project'
        })

        if (canceled || filePaths.length === 0) return null

        const projectDir = getNewProjectDir(filePaths[0], name)
        const templatesJsonPath = getAssetPath('templates/templates.json')
        const templatesData = JSON.parse(fs.readFileSync(templatesJsonPath, 'utf8'))
        const template = templatesData.templates.find(t => t.directory === templateDir)
        
        const runtimePath = getAssetPath('runtimes/runtimes.json')
        const runtimeData = JSON.parse(fs.readFileSync(runtimePath, 'utf8'))
        const runtime = runtimeData.runtimes.find(r => r.code === runtimeCode)

        const templateSrc = getAssetPath(`templates/${templateDir}`)
        if (!fs.existsSync(templateSrc)) throw new Error(`Template not found: ${templateSrc}`)

        // Templates declare every asset they need themselves; warn (but don't block) when
        // the chosen runtime doesn't match what the template was built for.
        const warnings = checkTemplateRuntimeCompatibility(runtime, templateSrc, runtimeCode)

        fs.cpSync(templateSrc, projectDir, { recursive: true })

        const oldProjPath = path.join(projectDir, 'project.arthurian')
        const newProjPath = path.join(projectDir, `${name}.arthurian`)
        
        if (fs.existsSync(oldProjPath)) {
            const projectData = JSON.parse(fs.readFileSync(oldProjPath, 'utf8'))
            projectData.projectName = name
            // A record of which Studio version created the project
            projectData.studioVersion = app.getVersion()
            if (template) {
                projectData.templateCode = template.code
                projectData.templateVersion = projectData.projectVersion
            }
            // The template's own version was recorded above; the new game starts its own
            projectData.projectVersion = '0.1.0'
            if (runtime) {
                projectData.runtimeCode = runtime.code
            }
            fs.writeFileSync(oldProjPath, JSON.stringify(projectData, null, 2), 'utf8')
            fs.renameSync(oldProjPath, newProjPath)
        }

        addRecentProject(newProjPath)
        return { path: newProjPath, warnings }
    } catch (e) {
        throw e
    }
})

ipcMain.handle('open-project', async (event, externalPath) => {
  let filePath = externalPath;
  if (!filePath) {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        filters: [{ name: 'Arthurian Project', extensions: ['arthurian'] }],
        properties: ['openFile']
      })
      if (canceled || filePaths.length === 0) return null
      filePath = filePaths[0]
  }

  const projectDir = path.dirname(filePath)
  if (!fs.existsSync(filePath)) {
    // If file doesn't exist (e.g. recent project moved/deleted), remove from list
    let recent = getRecentProjects();
    recent = recent.filter(p => p !== filePath);
    fs.writeFileSync(getRecentProjectsFile(), JSON.stringify(recent), 'utf8');
    throw new Error(`Project file not found: ${filePath}`);
  }

  addRecentProject(filePath)
  const content = fs.readFileSync(filePath, 'utf8')
  
  let project;
  try {
      project = JSON.parse(content)
  } catch (e) {
      const fixedContent = content
        .replace(/"appearancesFile: /g, '"appearancesFile": ')
        .replace(/"mobTypesFile: /g, '"mobTypesFile": ')
      project = JSON.parse(fixedContent)
  }

  const mobTypesPath = path.resolve(projectDir, project.mobTypesFile)
  const appearancesPath = path.resolve(projectDir, project.appearancesFile)
  const itemsPath = path.resolve(projectDir, project.itemsFile || 'data/items.json')
  const npcsPath = path.resolve(projectDir, project.npcsFile || 'data/npcs.json')
  const assetsPath = path.resolve(projectDir, project.assetsFile || 'data/assets.json')
  const objectTypesPath = path.resolve(projectDir, project.objectTypesFile || 'data/objectTypes.json')
  const scenarioPath = path.resolve(projectDir, project.scenarioFile || 'data/scenario.json')

  const mobTypes = JSON.parse(fs.readFileSync(mobTypesPath, 'utf8'))
  const appearances = JSON.parse(fs.readFileSync(appearancesPath, 'utf8'))
  const items = JSON.parse(fs.readFileSync(itemsPath, 'utf8'))
  const npcs = JSON.parse(fs.readFileSync(npcsPath, 'utf8'))
  let assets = []
  if (fs.existsSync(assetsPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(assetsPath, 'utf8'))
      assets = Array.isArray(parsed) ? parsed : (parsed.assets || [])
    } catch (e) {
      console.error('Error loading assets.json:', e)
      assets = []
    }
  }
  // Tilesets are purely a view over the project's own spritesheet assets: editors should
  // only ever work with what the project itself defines, not what the runtime inherits in.
  const tilesets = assets
    .filter(a => a.type === 'spritesheet')
    .map(a => ({
      id: a.key,
      file: a.url,
      tileWidth: a.width,
      tileHeight: a.height
    }))
  const objectTypes = fs.existsSync(objectTypesPath) ? JSON.parse(fs.readFileSync(objectTypesPath, 'utf8')) : []
  const projectScenario = fs.existsSync(scenarioPath) ? JSON.parse(fs.readFileSync(scenarioPath, 'utf8')) : undefined
  // scenario.json is a single settings object: the editor works on it with the runtime's
  // defaults filled in, so a partial project file still has every field the UI expects.
  const runtimeDir = getRuntimePath(project.runtimeCode)
  const runtimeScenario = readJsonIfExists(path.join(runtimeDir, 'scenario', 'scenario.json'))
  const scenario = projectScenario ? mergeDataFile(runtimeScenario, projectScenario) : null

  return {
    filePath,
    project,
    data: {
      mobTypes,
      appearances,
      items,
      npcs,
      tilesets,
      assets,
      objectTypes,
      scenario
    }
  }
})

ipcMain.handle('save-data', async (event, { filePath, data }) => {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8')
    return true
})

ipcMain.handle('load-file', async (event, filePath) => {
    try {
        if (!fs.existsSync(filePath)) return null
        return fs.readFileSync(filePath, 'utf8')
    } catch (e) {
        return null
    }
})

/**
 * Warns (doesn't block) when the runtime a template declares in its project.arthurian
 * (`runtimeCode`, `arthurianVersion`) doesn't match the one it's being paired with, or when
 * the template's own assets.json is missing an asset key or has the wrong type for one the
 * runtime's manifest says it needs to run.
 */
function checkTemplateRuntimeCompatibility(runtime, templateSrc, runtimeCode) {
    const warnings = []
    const template = readJsonIfExists(path.join(templateSrc, 'project.arthurian'))
    if (template?.runtimeCode && template.runtimeCode !== runtimeCode) {
        warnings.push(`This template was built for runtime "${template.runtimeCode}", not "${runtimeCode}".`)
    } else if (template?.arthurianVersion && runtime?.version && template.arthurianVersion !== runtime.version) {
        warnings.push(`This template was built for runtime version ${template.arthurianVersion}, but "${runtimeCode}" is at version ${runtime.version}.`)
    }

    const runtimeSrc = getRuntimePath(runtimeCode)
    const manifestPath = path.join(runtimeSrc, 'manifest.json')
    if (!fs.existsSync(manifestPath)) return warnings

    const requiredAssets = JSON.parse(fs.readFileSync(manifestPath, 'utf8')).requiredAssets || []
    const templateAssetsPath = path.join(templateSrc, 'data', 'assets.json')
    const templateAssets = fs.existsSync(templateAssetsPath)
        ? (JSON.parse(fs.readFileSync(templateAssetsPath, 'utf8')).assets || [])
        : []
    const byKey = new Map(templateAssets.map(a => [a.key, a]))

    requiredAssets.forEach(({ key, type }) => {
        const found = byKey.get(key)
        if (!found) {
            warnings.push(`Missing required asset "${key}" (${type}) that runtime "${runtimeCode}" needs.`)
        } else if (found.type !== type) {
            warnings.push(`Asset "${key}" is declared as "${found.type}" but runtime "${runtimeCode}" expects "${type}".`)
        }
    })
    return warnings
}

/** Absolute path of a runtime's folder, by code; falls back to oax6-nightly. */
function getRuntimePath(runtimeCode) {
    const runtimesJsonPath = getAssetPath('runtimes/runtimes.json')
    const runtimesData = JSON.parse(fs.readFileSync(runtimesJsonPath, 'utf8'))
    const runtime = runtimesData.runtimes.find(r => r.code === runtimeCode)
    const runtimeDir = runtime ? runtime.directory : 'oax6-nightly'
    return getAssetPath(`runtimes/${runtimeDir}`)
}

// Injected into every assembled game's index.html (Run and Build) so runtime errors are visible
// on screen instead of disappearing into a console nobody can open.
const ERROR_OVERLAY_SCRIPT = `
(function () {
  var box = null, list = null, count = 0;
  function ensure() {
    if (box) return true;
    var root = document.body || document.documentElement;
    if (!root) return false;
    box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:45%;overflow:auto;z-index:2147483647;background:rgba(120,0,0,0.92);color:#fff;font:12px/1.4 monospace;padding:8px 12px;border-top:2px solid #ff6b6b;white-space:pre-wrap;';
    var bar = document.createElement('div');
    bar.style.cssText = 'display:flex;gap:8px;margin-bottom:6px;font-weight:bold;';
    var title = document.createElement('span');
    title.textContent = 'Game error';
    title.style.flexGrow = '1';
    var copy = document.createElement('button');
    copy.textContent = 'Copy';
    copy.onclick = function () { try { navigator.clipboard.writeText(list.innerText); } catch (e) {} };
    var close = document.createElement('button');
    close.textContent = 'Dismiss';
    close.onclick = function () { box.style.display = 'none'; };
    bar.appendChild(title); bar.appendChild(copy); bar.appendChild(close);
    list = document.createElement('div');
    box.appendChild(bar); box.appendChild(list);
    root.appendChild(box);
    return true;
  }
  function report(text) {
    if (count > 50) return;
    count++;
    if (!ensure()) { setTimeout(function () { report(text); }, 100); return; }
    box.style.display = 'block';
    var item = document.createElement('div');
    item.style.cssText = 'margin-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.2);padding-bottom:4px;';
    item.textContent = text;
    list.appendChild(item);
  }
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && (t.src || t.href)) { report('Failed to load: ' + (t.src || t.href)); return; }
    report((e.message || 'Error') + (e.filename ? '\\n  at ' + e.filename + ':' + e.lineno + ':' + e.colno : '') + (e.error && e.error.stack ? '\\n' + e.error.stack : ''));
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    report('Unhandled promise rejection: ' + (r && r.stack ? r.stack : String(r)));
  });
  var origError = console.error;
  console.error = function () {
    try { report(Array.prototype.map.call(arguments, function (a) { return a && a.stack ? a.stack : String(a); }).join(' ')); } catch (e) {}
    return origError.apply(console, arguments);
  };
  // Phaser reports failed asset loads as warnings
  var origWarn = console.warn;
  console.warn = function () {
    try {
      var msg = Array.prototype.map.call(arguments, String).join(' ');
      if (/error loading|failed to load|could not load|unable to load/i.test(msg)) report(msg);
    } catch (e) {}
    return origWarn.apply(console, arguments);
  };
})();
`

async function assembleProject(projectDir, runtimeCode, targetDir) {
    const runtimeSrc = getRuntimePath(runtimeCode)
    
    if (fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true })
    }
    fs.mkdirSync(targetDir, { recursive: true })

    if (fs.existsSync(runtimeSrc)) {
        fs.cpSync(runtimeSrc, targetDir, { recursive: true })
    } else {
        const defaultSrc = getAssetPath('runtimes/oax6-nightly')
        if (fs.existsSync(defaultSrc)) {
            fs.cpSync(defaultSrc, targetDir, { recursive: true })
        } else {
            throw new Error(`Critical: Runtime source not found: ${runtimeSrc}`)
        }
    }

    // scenario.json is the only file the runtime provides a real base layer for (default
    // config, starting state); everything else in a project's data/ is its own content
    // and is copied over as-is (see dataMerge.js).
    const dataSrc = path.join(projectDir, 'data')
    const dataDest = path.join(targetDir, 'scenario')
    const runtimeScenario = readJsonIfExists(path.join(dataDest, 'scenario.json'))
    if (fs.existsSync(dataSrc)) {
        fs.mkdirSync(dataDest, { recursive: true })
        fs.cpSync(dataSrc, dataDest, { recursive: true })
        const projectScenarioPath = path.join(dataSrc, 'scenario.json')
        const projectScenario = readJsonIfExists(projectScenarioPath)
        if (projectScenario !== undefined) {
            const merged = mergeDataFile(runtimeScenario, projectScenario)
            fs.writeFileSync(path.join(dataDest, 'scenario.json'), JSON.stringify(merged, null, 2), 'utf8')
        }
    }

    const mapsSrc = path.join(projectDir, 'maps')
    const mapsDest = path.join(targetDir, 'scenario', 'maps')
    if (fs.existsSync(mapsSrc)) {
        fs.mkdirSync(mapsDest, { recursive: true })
        fs.cpSync(mapsSrc, mapsDest, { recursive: true })
    }

    const resSrc = path.join(projectDir, 'res')
    const resDest = path.join(targetDir, 'assets')
    if (fs.existsSync(resSrc)) {
        fs.mkdirSync(resDest, { recursive: true })
        fs.cpSync(resSrc, resDest, { recursive: true })
    }

    // Here we need to customize the runtime by replacing stuff, initially in index.html we need to inject the window name
    const indexPath = path.join(targetDir, 'index.html');
    const scenarioData = JSON.parse(fs.readFileSync(path.join(targetDir, 'scenario', 'scenario.json')));
    const indexContent = fs.readFileSync(indexPath, 'utf8')
        .replace(/<title>.*?<\/title>/, '<title>' + scenarioData.config.windowTitle + '</title>')
        .replace('<head>', '<head><script>' + ERROR_OVERLAY_SCRIPT + '</script>');
    fs.writeFileSync(indexPath, indexContent, 'utf8');
}

ipcMain.handle('open-in-explorer', async (event, dirPath) => {
    const { shell } = require('electron')
    const err = await shell.openPath(dirPath)
    return err === ''
})

ipcMain.handle('run-project', async (event, projectDir, runtimeCode) => {
    try {
        const tmpDir = path.join(app.getPath('temp'), 'arthurian-run-tmp')
        await assembleProject(projectDir, runtimeCode, tmpDir)

        const port = await getFreePort()
        await startStaticServer(tmpDir, port)

        if (runWindow) {
          runWindow.loadURL(`http://localhost:${port}`)
          runWindow.focus()
        } else {
          runWindow = new BrowserWindow({
            width: 1024,
            height: 768,
            title: 'Arthurian - Running Project',
            webPreferences: {
              nodeIntegration: false,
              contextIsolation: true
            }
          })
          runWindow.setMenu(null)
          // Surface problems that happen outside the page's own JS (crashes, load failures)
          runWindow.webContents.on('render-process-gone', (e, details) => {
            dialog.showErrorBox('Game crashed', 'The game process ended unexpectedly: ' + details.reason)
          })
          runWindow.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
            if (isMainFrame) dialog.showErrorBox('Game failed to load', desc + ' (' + url + ')')
          })
          runWindow.webContents.on('console-message', (e, level, message, line, source) => {
            if (level >= 3) console.error(`[Game] ${message} (${source}:${line})`)
          })
          // F12 / Ctrl+Shift+I open DevTools for the running game (the menu that normally offers it is hidden)
          runWindow.webContents.on('before-input-event', (e, input) => {
            if (input.type === 'keyDown' && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) {
              runWindow.webContents.toggleDevTools()
            }
          })
          runWindow.loadURL(`http://localhost:${port}`)
          runWindow.on('closed', () => {
            runWindow = null
            stopStaticServer()
          })
        }

        return true
    } catch (e) {
        throw e
    }
})

// Wraps a square PNG as a platform icon file (ICO/ICNS can both embed PNG data directly).
// Returns the written path, or null if the PNG is unusable for this platform.
function convertPngToPlatformIcon(pngPath, platform, outDir) {
    const png = fs.readFileSync(pngPath)
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    if (png.length < 24 || !png.subarray(0, 8).equals(sig)) return null
    const w = png.readUInt32BE(16)
    const h = png.readUInt32BE(20)
    if (w !== h) return null

    if (platform === 'win32') {
        if (w > 256) return null
        const header = Buffer.alloc(22)
        header.writeUInt16LE(1, 2)              // type: icon
        header.writeUInt16LE(1, 4)              // image count
        header[6] = w === 256 ? 0 : w           // width (0 means 256)
        header[7] = h === 256 ? 0 : h
        header.writeUInt16LE(1, 10)             // planes
        header.writeUInt16LE(32, 12)            // bits per pixel
        header.writeUInt32LE(png.length, 14)    // image size
        header.writeUInt32LE(22, 18)            // image offset
        const out = path.join(outDir, 'arthurian-game-icon.ico')
        fs.writeFileSync(out, Buffer.concat([header, png]))
        return out
    }
    if (platform === 'darwin') {
        const types = { 128: 'ic07', 256: 'ic08', 512: 'ic09', 1024: 'ic10' }
        const type = types[w]
        if (!type) return null
        const chunk = Buffer.alloc(8)
        chunk.write(type, 0, 'ascii')
        chunk.writeUInt32BE(8 + png.length, 4)
        const head = Buffer.alloc(8)
        head.write('icns', 0, 'ascii')
        head.writeUInt32BE(8 + chunk.length + png.length, 4)
        const out = path.join(outDir, 'arthurian-game-icon.icns')
        fs.writeFileSync(out, Buffer.concat([head, chunk, png]))
        return out
    }
    return null
}

// Ships the project's CREDITS.md (attribution for template assets) next to the built game
function copyCreditsToBuild(projectDir, artifactDir) {
    try {
        const credits = path.join(projectDir, 'CREDITS.md')
        if (fs.existsSync(credits) && fs.statSync(artifactDir).isDirectory()) {
            fs.copyFileSync(credits, path.join(artifactDir, 'CREDITS.md'))
        }
    } catch (e) {
        console.warn('[Build] Could not copy CREDITS.md:', e.message)
    }
}

ipcMain.handle('build-project', async (event, projectDir, runtimeCode, projectName, projectVersion, projectIcon) => {
    const sendStatus = (status) => {
        if (!event.sender.isDestroyed()) {
            event.sender.send('build-status', status)
        }
    }

    console.log(`[Build] START: "${projectName}" in "${projectDir}"`)
    sendStatus('Starting build...')
    const buildId = Date.now()
    const buildStagingDir = path.join(app.getPath('temp'), `arthurian-build-${buildId}`)
    
    try {
        // A project-supplied icon must be valid; fail before doing any work rather than silently using the default
        let projectIconFile = null
        if (projectIcon && (process.platform === 'win32' || process.platform === 'darwin')) {
            const projectIconPath = path.join(projectDir, projectIcon)
            if (!fs.existsSync(projectIconPath)) {
                throw new Error(`Game icon "${projectIcon}" was not found. Choose another icon or clear it in Project Information.`)
            }
            projectIconFile = convertPngToPlatformIcon(projectIconPath, process.platform, app.getPath('temp'))
            if (!projectIconFile) {
                throw new Error(`Game icon "${projectIcon}" is not usable. It must be a square PNG: up to 256px for Windows, 128/256/512/1024px for macOS.`)
            }
        }

        const { canceled, filePaths } = await dialog.showOpenDialog({
            properties: ['openDirectory', 'createDirectory'],
            title: 'Select Build Output Directory'
        })

        if (canceled || filePaths.length === 0) return null
        const outputDir = filePaths[0]
        console.log(`[Build] Output directory selected: ${outputDir}`)

        sendStatus('Assembling project files...')
        await assembleProject(projectDir, runtimeCode, buildStagingDir)
        
        const pkgJson = {
            name: projectName.toLowerCase().replace(/\s+/g, '-'),
            version: projectVersion || '0.1.0',
            description: projectName,
            // @electron/packager needs an author to fill in the Windows exe metadata (set when an icon is applied)
            author: projectName,
            main: 'main.js'
        }
        fs.writeFileSync(path.join(buildStagingDir, 'package.json'), JSON.stringify(pkgJson, null, 2))

        const mainJs = `
const { app, BrowserWindow, Menu, dialog } = require('electron')
const path = require('path')

// No application menu (also covers macOS, where setMenu has no effect)
Menu.setApplicationMenu(null)

function createWindow() {
  const win = new BrowserWindow({
    width: 1024,
    height: 768,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  })
  win.setMenu(null)
  // Surface problems outside the page's own JS (the page shows its own in-game error overlay)
  win.webContents.on('render-process-gone', (e, details) => {
    dialog.showErrorBox('Game crashed', 'The game process ended unexpectedly: ' + details.reason)
  })
  win.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    if (isMainFrame) dialog.showErrorBox('Game failed to load', desc + ' (' + url + ')')
  })
  win.loadFile(path.join(__dirname, 'index.html'))
}

process.on('uncaughtException', (err) => {
  dialog.showErrorBox('Unexpected error', String(err && err.stack ? err.stack : err))
})

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  app.quit()
})
`
        fs.writeFileSync(path.join(buildStagingDir, 'main.js'), mainJs)

        sendStatus('Packaging application (this takes a few minutes)...')

        return new Promise((resolve, reject) => {
            const statusFilePath = path.join(app.getPath('temp'), `arthurian-build-status-${Date.now()}.json`)
            const logFilePath = path.join(app.getPath('temp'), `arthurian-build-log-${Date.now()}.log`)
            const nodeModulesPath = getAssetPath('node_modules')
            
            const utilityContent = `
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const statusFile = ${JSON.stringify(statusFilePath)};
const logFile = ${JSON.stringify(logFilePath)};
const nodeModulesPath = ${JSON.stringify(nodeModulesPath)};

function log(msg) {
    try {
        const line = '[' + new Date().toISOString() + '] ' + msg + '\\n';
        fs.appendFileSync(logFile, line);
    } catch (e) {}
}

function writeStatus(status) {
    try {
        fs.writeFileSync(statusFile, JSON.stringify(status));
    } catch (e) {}
}

async function runBuild() {
    const packagerEntry = path.join(nodeModulesPath, '@electron', 'packager', 'dist', 'index.js');
    const { packager } = await import(pathToFileURL(packagerEntry).href);

    const args = process.argv.slice(2);
    const [buildStagingDir, projectName, platform, arch, outputDir, electronVersion, appVersion, iconPath] = args;

    log('Starting build for ' + projectName);
    writeStatus({ state: 'started', projectName });

    try {
        log('Executing packager...');
        const appPaths = await packager({
            dir: buildStagingDir,
            name: projectName,
            platform: platform,
            arch: arch,
            out: outputDir,
            overwrite: true,
            asar: true,
            prune: false,
            electronVersion: electronVersion,
            appVersion: appVersion,
            ...(iconPath ? { icon: iconPath } : {}),
            quiet: true
        });

        log('Packager finished: ' + JSON.stringify(appPaths));

        const finalPath = (appPaths && appPaths.length > 0) ? appPaths[0] : null;
        if (finalPath && fs.existsSync(finalPath)) {
            log('Artifact found: ' + finalPath);
            writeStatus({ state: 'success', artifactPath: path.resolve(finalPath) });
            setTimeout(() => process.exit(0), 1000);
        } else {
            log('Artifact missing after build');
            writeStatus({ state: 'error', error: 'Artifact not found' });
            process.exit(1);
        }
    } catch (err) {
        log('Packager error: ' + err.message);
        writeStatus({ state: 'error', error: err.message });
        process.exit(1);
    }
}

runBuild();
`
            const utilityPath = path.join(app.getPath('temp'), `arthurian-build-util-${Date.now()}.js`)
            fs.writeFileSync(utilityPath, utilityContent)

            const nodePath = findNodeExecutable()
            if (!nodePath) {
                throw new Error(
                    'Could not find a Node.js installation on this machine. ' +
                    'Please install Node.js from https://nodejs.org, or set ARTHURIAN_NODE_PATH ' +
                    'to point at your node binary.'
                )
            }
            
            // Packager wants .ico on Windows and .icns on macOS; Linux needs none
            const iconFile = process.platform === 'win32' ? 'icon.ico' : process.platform === 'darwin' ? 'icon.icns' : null
            const candidateIcon = iconFile ? getAssetPath(path.join('build', iconFile)) : null
            const buildIconPath = projectIconFile || (candidateIcon && fs.existsSync(candidateIcon) ? candidateIcon : null)

            const args = [
                utilityPath,
                buildStagingDir,
                projectName,
                process.platform,
                process.arch,
                outputDir,
                process.versions.electron,
                projectVersion || '0.1.0',
                buildIconPath || ''
            ]

            console.log(`[Build] Spawning: ${nodePath} ${args.join(' ')}`)

            const child = spawn(nodePath, args, {
                env: { 
                    ...process.env, 
                    NODE_PATH: nodeModulesPath
                }
            })

            let stdoutContent = ''
            let stderrContent = ''

            child.stdout.on('data', (data) => {
                console.log(`[Build Utility stdout]: ${data}`)
                stdoutContent += data + '\n'
            })
            child.stderr.on('data', (data) => {
                console.error(`[Build Utility stderr]: ${data}`)
                stderrContent += data + '\n'
            })

            let lastStatus = null
            const pollInterval = setInterval(() => {
                if (fs.existsSync(statusFilePath)) {
                    try {
                        const status = JSON.parse(fs.readFileSync(statusFilePath, 'utf8'))
                        if (JSON.stringify(status) !== JSON.stringify(lastStatus)) {
                            lastStatus = status
                            if (status.state === 'started') sendStatus('Starting build...')
                            if (status.state === 'error') sendStatus(`Build error: ${status.error}`)
                        }
                    } catch (e) {}
                }
            }, 2000)

            const buildTimeout = setTimeout(() => {
                child.kill()
                clearInterval(pollInterval)
                reject(new Error('Build timed out after 10 minutes.'))
            }, 600000)

            child.on('close', (code) => {
                clearInterval(pollInterval)
                clearTimeout(buildTimeout)
                console.log(`[Build] Utility process closed with code: ${code}`)
                
                let finalStatus = null
                if (fs.existsSync(statusFilePath)) {
                    try {
                        finalStatus = JSON.parse(fs.readFileSync(statusFilePath, 'utf8'))
                    } catch (e) {}
                }

                try { fs.rmSync(utilityPath, { force: true }) } catch (e) {}

                if (finalStatus && finalStatus.state === 'success' && finalStatus.artifactPath && fs.existsSync(finalStatus.artifactPath)) {
                    sendStatus('Build complete!')
                    try { fs.rmSync(buildStagingDir, { recursive: true, force: true }) } catch (e) {}
                    copyCreditsToBuild(projectDir, finalStatus.artifactPath)
                    resolve(finalStatus.artifactPath)
                } else {
                    let logContent = fs.existsSync(logFilePath) ? fs.readFileSync(logFilePath, 'utf8') : 'No log found.'
                    let errorContent = finalStatus ? finalStatus.error : 'Unknown error'

                    logContent += '----\n' + stdoutContent
                    errorContent += '----\n' + stderrContent
                    
                    const finalOutputDirContents = fs.existsSync(outputDir) ? fs.readdirSync(outputDir).filter(f => f !== '.DS_Store') : []
                    const sanitizedName = projectName.toLowerCase().replace(/\s+/g, '-')
                    const found = finalOutputDirContents.find(item => item.toLowerCase().includes(sanitizedName))
                    
                    if (found) {
                        const foundPath = path.join(outputDir, found)
                        sendStatus('Build complete!')
                        try { fs.rmSync(buildStagingDir, { recursive: true, force: true }) } catch (e) {}
                        copyCreditsToBuild(projectDir, foundPath)
                        resolve(foundPath)
                    } else {
                        reject(new Error(`Build failed or artifact not found.\n\nError: ${errorContent}\n\nLast Log:\n${logContent.split('\n').slice(-5).join('\n')}`))
                    }
                }
            })

            child.on('error', (err) => {
                clearInterval(pollInterval)
                clearTimeout(buildTimeout)
                console.error(`[Build] Spawn error:`, err)
                reject(err)
            })
        })
    } catch (e) {
        throw e
    }
})

ipcMain.handle('list-files', async (event, dirPath) => {
    try {
        if (!fs.existsSync(dirPath)) return []
        const files = fs.readdirSync(dirPath)
        return files.filter(file => fs.statSync(path.join(dirPath, file)).isFile())
    } catch (e) {
        return []
    }
})
