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
  const sources = [
    'briefing.ts',
    'panel.tsx',
    'orca-status.ts',
    'coach.tsx',
    'task-board.tsx',
    'first-version.tsx',
    'build-with-me.tsx',
    'task-notes.tsx',
    'product-map.tsx',
    'feature-records.ts',
    'build-together.tsx',
    'workspace-save.ts',
    'privacy.tsx',
    'mission-control.tsx'
  ].map(source)
  const runtime = sources.join('\n')
  assert.deepEqual([...runtime.matchAll(/from ['"]([^'"]+)['"]/g)].map((m) => m[1]).sort(), [
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './build-together',
    './build-with-me',
    './coach',
    './feature-records',
    './feature-records',
    './feature-records',
    './first-version',
    './mission-control',
    './orca-status',
    './privacy',
    './product-map',
    './task-board',
    './task-board',
    './task-board',
    './task-notes',
    './task-notes',
    './workspace-save',
    './workspace-save',
    './workspace-save',
    './workspace-save',
    './workspace-save',
    './workspace-save',
    'orca',
    'orca',
    'orca',
    'orca',
    'orca',
    'orca',
    'orca',
    'orca',
    'orca',
    'orca',
    'orca',
    'orca'
  ])
  assert.deepEqual(
    [...runtime.matchAll(/host\.call\(['"]([^'"]+)/g)].map((m) => m[1]),
    ['workspace.readContext', 'agents.list', 'workspace.readContext']
  )
  const allowed =
    /'(learning|checklist|briefings|removed|firstVersion|projectMemory)',\s*(?:\[\]|null),\s*\{\s*persist: 'workspace'\s*\}/g
  assert.deepEqual(
    [...runtime.matchAll(allowed)].map((m) => m[1]),
    ['learning', 'checklist', 'briefings', 'removed', 'firstVersion', 'projectMemory']
  )
  assert.doesNotMatch(
    runtime.replace(allowed, ''),
    /\b(?:import\s*\(|require\s*\(|fetch|WebSocket|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|persist|storage|secrets|settings\.set|shell\.|files\.|plugin\.|process\.|console\.)/
  )
})
