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
    'project-coaching.ts',
    'task-board.tsx',
    'first-version.tsx',
    'build-with-me.tsx',
    'guided-test.tsx',
    'launch-review.tsx',
    'builder-help.tsx',
    'task-notes.tsx',
    'product-map.tsx',
    'feature-records.ts',
    'build-together.tsx',
    'workspace-save.ts',
    'privacy.tsx',
    'build-my-team.tsx',
    'first-mission.tsx',
    'practice-tour.tsx',
    'ask-guide.tsx',
    'draft-transfer.tsx',
    'build-mentor.tsx',
    'mentor-prompts.ts',
    'mentor-step.ts',
    'mentor-focus.tsx',
    'mission-control.tsx',
    'adventure.tsx',
    'quest-deck.ts',
    'founder-simulator.tsx',
    'founder-council.tsx',
    'creation-story.tsx'
  ].map(source)
  const runtime = sources.join('\n')
  assert.deepEqual([...runtime.matchAll(/from ['"]([^'"]+)['"]/g)].map((m) => m[1]).sort(), [
    './adventure',
    './ask-guide',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './briefing',
    './build-mentor',
    './build-my-team',
    './build-together',
    './build-with-me',
    './build-with-me',
    './builder-help',
    './builder-help',
    './coach',
    './coach',
    './creation-story',
    './draft-transfer',
    './draft-transfer',
    './feature-records',
    './feature-records',
    './feature-records',
    './feature-records',
    './feature-records',
    './feature-records',
    './feature-records',
    './first-mission',
    './first-mission',
    './first-version',
    './founder-council',
    './founder-simulator',
    './guided-test',
    './guided-test',
    './launch-review',
    './launch-review',
    './mentor-focus',
    './mentor-focus',
    './mentor-focus',
    './mentor-focus',
    './mentor-prompts',
    './mentor-step',
    './mission-control',
    './orca-status',
    './orca-status',
    './practice-tour',
    './privacy',
    './product-map',
    './project-coaching',
    './quest-deck',
    './task-board',
    './task-board',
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
    /'(learning|checklist|briefings|removed|firstVersion|launchReview|projectMemory|firstMission|adventure)',\s*(?:\[\]|null),\s*\{\s*persist: 'workspace'\s*\}/g
  assert.deepEqual(
    [...runtime.matchAll(allowed)].map((m) => m[1]),
    [
      'learning',
      'checklist',
      'briefings',
      'removed',
      'firstVersion',
      'launchReview',
      'projectMemory',
      'firstMission',
      'adventure'
    ]
  )
  assert.doesNotMatch(
    runtime.replace(allowed, ''),
    /\b(?:import\s*\(|require\s*\(|fetch|WebSocket|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|persist|storage|secrets|settings\.set|shell\.|files\.|plugin\.|process\.|console\.)/
  )
})
