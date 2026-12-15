import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')

test('one panel, two read grants, no worker, commands, hooks or background contributions', () => {
  const manifest = JSON.parse(source('orca-plugin.json'))
  assert.equal(manifest.execution, 'sandboxed-ui')
  assert.equal(manifest.main, undefined)
  assert.deepEqual(manifest.capabilities, [{ kind: 'workspace:read' }, { kind: 'agent:read' }])
  assert.deepEqual(Object.keys(manifest.contributes), ['panels'])
  const { panels } = manifest.contributes
  assert.equal(panels.length, 1)
  assert.equal(panels[0].entry, 'panel.tsx')
  assert.equal(panels[0].ui, 'components')
})

test('runtime dependencies and host calls stay within the status-only boundary', () => {
  const sources = ['briefing.ts', 'panel.tsx', 'orca-status.ts', 'coach.tsx', 'task-board.tsx'].map(
    source
  )
  const runtime = sources.join('\n')
  assert.deepEqual([...runtime.matchAll(/from ['"]([^'"]+)['"]/g)].map((m) => m[1]).sort(), [
    './briefing',
    './briefing',
    './briefing',
    './coach',
    './orca-status',
    './task-board',
    'orca',
    'orca',
    'orca',
    'orca'
  ])
  assert.deepEqual(
    [...runtime.matchAll(/host\.call\(['"]([^'"]+)/g)].map((m) => m[1]),
    ['workspace.readContext', 'agents.list', 'workspace.readContext']
  )
  assert.equal(runtime.match(/persist:\s*'workspace'/g)?.length, 1)
  assert.doesNotMatch(
    runtime.replace(/persist:\s*'workspace'/, ''),
    /\b(?:import\s*\(|require\s*\(|fetch|WebSocket|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|persist|storage|secrets|settings\.set|shell\.|files\.|plugin\.|process\.|console\.)/
  )
})
