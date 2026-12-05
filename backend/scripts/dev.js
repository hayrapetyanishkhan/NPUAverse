import { spawn } from 'node:child_process'

const children = []
let stopping = false

function stop() {
  if (stopping) return
  stopping = true

  for (const child of children) {
    if (child.exitCode !== null || child.pid === undefined) continue

    try {
      if (process.platform === 'win32') child.kill('SIGTERM')
      else process.kill(-child.pid, 'SIGTERM')
    } catch {
      child.kill('SIGTERM')
    }
  }
}

for (const script of ['dev:backend', 'dev:frontend']) {
  const child = spawn('npm', ['run', script], {
    stdio: 'inherit',
    detached: process.platform !== 'win32',
  })

  children.push(child)

  child.on('error', (error) => {
    console.error(`Could not start ${script}:`, error.message)
    process.exitCode = 1
    stop()
  })

  child.on('exit', (code) => {
    if (stopping) return
    process.exitCode = code || 1
    stop()
  })
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)
