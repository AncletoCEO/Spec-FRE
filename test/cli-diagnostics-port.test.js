import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const TEST_DIR = dirname(fileURLToPath(import.meta.url))
const CLI = join(TEST_DIR, '..', 'src', 'cli', 'index.js')

function withDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'ancleto-fre-diag-'))
  try {
    return fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
}

describe('cli-diagnostics — help sin efecto', () => {
  it('memory --help imprime uso, sale 0 y no escribe nada', () => {
    withDir((dir) => {
      const r = spawnSync(process.execPath, [CLI, 'memory', '--help'], { cwd: dir, encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)
      assert.match(r.stdout, /ancleto-fre memory/)
      assert.equal(existsSync(join(dir, '.ancleto-fre')), false)
    })
  })

  it('specs merge --help imprime uso, sale 0 y no escribe nada', () => {
    withDir((dir) => {
      const r = spawnSync(process.execPath, [CLI, 'specs', 'merge', '--help'], { cwd: dir, encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)
      assert.match(r.stdout, /specs merge --change/)
      assert.equal(existsSync(join(dir, 'aspec')), false)
    })
  })

  it('install --help no modifica el directorio', () => {
    withDir((dir) => {
      const r = spawnSync(process.execPath, [CLI, 'install', '--project', dir, '--help'], { cwd: dir, encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)
      assert.match(r.stdout, /ancleto-fre install/)
      assert.equal(existsSync(join(dir, '.ancleto-fre.rc')), false)
    })
  })
})

describe('cli-diagnostics — discovery --check', () => {
  it('reporta seedMapPresent también en estado MISSING', () => {
    withDir((dir) => {
      const r = spawnSync(process.execPath, [CLI, 'discovery', '--check'], { cwd: dir, encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)
      const out = JSON.parse(r.stdout)
      assert.equal(out.state, 'MISSING')
      assert.equal(out.seedMapPresent, false)
      assert.equal(typeof out.config.exclude, 'object')
    })
  })
})
