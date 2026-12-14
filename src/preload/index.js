const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electron', {
  openProject: (filePath) => ipcRenderer.invoke('open-project', filePath),
  saveData: (filePath, data) => ipcRenderer.invoke('save-data', { filePath, data }),
  loadFile: (filePath) => ipcRenderer.invoke('load-file', filePath),
  listFiles: (dirPath) => ipcRenderer.invoke('list-files', dirPath),
  openInExplorer: (dirPath) => ipcRenderer.invoke('open-in-explorer', dirPath),
  runProject: (projectDir, runtimeCode) => ipcRenderer.invoke('run-project', projectDir, runtimeCode),
  buildProject: (projectDir, runtimeCode, projectName, projectVersion, projectIcon) => ipcRenderer.invoke('build-project', projectDir, runtimeCode, projectName, projectVersion, projectIcon),
  getTemplates: () => ipcRenderer.invoke('get-templates'),
  getRuntimes: () => ipcRenderer.invoke('get-runtimes'),
  getRecentProjects: () => ipcRenderer.invoke('get-recent-projects'),
  createProject: (name, templateDir, runtimeCode) => ipcRenderer.invoke('create-project', { name, templateDir, runtimeCode }),
  onMenuAction: (callback) => {
    const listener = (event, action) => callback(action)
    ipcRenderer.on('menu-action', listener)
    return () => ipcRenderer.removeListener('menu-action', listener)
  },
  onBuildStatus: (callback) => {
    const listener = (event, status) => callback(status)
    ipcRenderer.on('build-status', listener)
    return () => ipcRenderer.removeListener('build-status', listener)
  }
})
