const { app, BrowserWindow, ipcMain, dialog, protocol, net: electronNet } = require('electron')
const path = require('path')
const fs = require('fs')
const { pathToFileURL } = require('url')
const { spawn } = require('child_process')
import { getFreePort, startStaticServer, stopStaticServer } from './staticServer'
import { createMenu } from './menu'
import { findNodeExecutable } from './findNodeExecutable'
import { mergeDataFile, readJsonIfExists } from './dataMerge'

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
            if (/^\/[a-zA-Z]:/.test(filePath)) {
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
            title: 'Select Project Directory'
        })

        if (canceled || filePaths.length === 0) return null

        const projectDir = filePaths[0]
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
        const warnings = checkTemplateRuntimeCompatibility(template, runtime, templateSrc, runtimeCode)

        fs.cpSync(templateSrc, projectDir, { recursive: true })

        const oldProjPath = path.join(projectDir, 'project.arthurian')
        const newProjPath = path.join(projectDir, `${name}.arthurian`)
        
        if (fs.existsSync(oldProjPath)) {
            const projectData = JSON.parse(fs.readFileSync(oldProjPath, 'utf8'))
            projectData.projectName = name
            if (template) {
                projectData.templateCode = template.code
                projectData.templateVersion = template.version
            }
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
 * Warns (doesn't block) when a template's declared target runtime doesn't match the one
 * it's being paired with, or when the template's own assets.json is missing an asset key
 * or has the wrong type for one the runtime's manifest says it needs to run.
 */
function checkTemplateRuntimeCompatibility(template, runtime, templateSrc, runtimeCode) {
    const warnings = []
    if (template?.runtimeCode && template.runtimeCode !== runtimeCode) {
        warnings.push(`This template was built for runtime "${template.runtimeCode}", not "${runtimeCode}".`)
    } else if (template?.runtimeVersion && runtime?.version && template.runtimeVersion !== runtime.version) {
        warnings.push(`This template was built for runtime version ${template.runtimeVersion}, but "${runtimeCode}" is at version ${runtime.version}.`)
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
    const indexContent = fs.readFileSync(indexPath, 'utf8').replace(/<title>.*?<\/title>/, '<title>' + scenarioData.config.windowTitle + '</title>');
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

ipcMain.handle('build-project', async (event, projectDir, runtimeCode, projectName, projectVersion) => {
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
            main: 'main.js'
        }
        fs.writeFileSync(path.join(buildStagingDir, 'package.json'), JSON.stringify(pkgJson, null, 2))

        const mainJs = `
const { app, BrowserWindow } = require('electron')
const path = require('path')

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
  win.loadFile(path.join(__dirname, 'index.html'))
}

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
    const [buildStagingDir, projectName, platform, arch, outputDir, electronVersion, appVersion] = args;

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
            
            const args = [
                utilityPath,
                buildStagingDir,
                projectName,
                process.platform,
                process.arch,
                outputDir,
                process.versions.electron,
                projectVersion || '0.1.0'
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
