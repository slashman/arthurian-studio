const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const os = require('os')


function findNodeExecutableCandidate(){
  // 1. Let the user override via env var or app setting
  if (process.env.ARTHURIAN_NODE_PATH && fs.existsSync(process.env.ARTHURIAN_NODE_PATH)) {
    return process.env.ARTHURIAN_NODE_PATH
  }

  // 2. Ask the shell — this is the important one on macOS/Linux, since a
  //    GUI-launched app doesn't inherit the PATH your terminal/nvm sets up.
  //    Running through a login shell (-l) sources .zshrc/.bash_profile/nvm.
  try {
    const shell = process.env.SHELL || '/bin/zsh'
    const cmd = process.platform === 'win32'
      ? execFileSync('where', ['node'], { encoding: 'utf8' })
      : execFileSync(shell, ['-l', '-c', 'command -v node'], { encoding: 'utf8' })
    const found = cmd.split('\n')[0].trim()
    if (found && fs.existsSync(found)) return found
  } catch (_) { /* fall through */ }

  // 3. Check common install locations as a last resort
  const home = os.homedir()
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\nodejs\\node.exe',
        path.join(home, 'AppData', 'Roaming', 'nvm')
      ]
    : [
        '/usr/local/bin/node',
        '/opt/homebrew/bin/node',
        '/usr/bin/node',
        path.join(home, '.nvm', 'versions', 'node') // needs version subdir resolution
      ]

  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
  }

  // 4. nvm stores versions in subdirectories — pick the latest if present
  const nvmDir = path.join(home, '.nvm', 'versions', 'node')
  if (fs.existsSync(nvmDir)) {
    const versions = fs.readdirSync(nvmDir).sort().reverse()
    for (const v of versions) {
      const bin = path.join(nvmDir, v, 'bin', 'node')
      if (fs.existsSync(bin)) return bin
    }
  }
  return null;
}

export function findNodeExecutable() {
  const candidate = findNodeExecutableCandidate()

  if (candidate) {
    try {
      const version = execFileSync(candidate, ['--version'], { encoding: 'utf8' }).trim()
      const major = parseInt(version.replace('v', '').split('.')[0], 10)
      const minor = parseInt(version.split('.')[1], 10)
      if (major < 22 || (major === 22 && minor < 12)) {
        console.error(`[Build] Found Node ${version}, but it's older than the recommended minimum (22.12+).`)
        // decide: reject and prompt user to upgrade, or proceed and rely on the import() fix
      }
    } catch (e) {
        console.error(e)
    }
    return candidate;
  }

  return null
}
