const { Menu, app } = require('electron')

function createMenu(win) {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Project',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            win.webContents.send('menu-action', 'new-project')
          }
        },
        {
          label: 'Load Project',
          accelerator: 'CmdOrCtrl+O',
          click: () => {
            win.webContents.send('menu-action', 'load-project')
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          role: 'quit'
        }
      ]
    },
    {
      label: 'Project',
      submenu: [
        {
          label: 'Project Info',
          click: () => {
            win.webContents.send('menu-action', 'project-info')
          }
        },
        {
          label: 'Run Project',
          accelerator: 'F5',
          click: () => {
            win.webContents.send('menu-action', 'run-project')
          }
        },
        {
          label: 'Build Project',
          accelerator: 'CmdOrCtrl+B',
          click: () => {
            win.webContents.send('menu-action', 'build-project')
          }
        }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Quickstart',
          click: () => {
            win.webContents.send('menu-action', 'quickstart')
          }
        }
      ]
    }
  ]

  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}

module.exports = { createMenu }
export { createMenu }
