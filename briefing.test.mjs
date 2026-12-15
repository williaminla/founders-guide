import { test } from 'node:test'
import assert from 'node:assert/strict'
import { brief } from './briefing.ts'

test('the oldest decision takes priority over a completed change', () => {
  const result = brief([
    { name: 'Claude Code', status: 'done', since: 1 },
    { name: 'Gemini', status: 'waiting', since: 5 },
    { name: 'Codex', status: 'blocked', since: 2 }
  ])
  assert.equal(result.title, '2 agents need you')
  assert.match(result.next, /Codex/)
})

test('missing evidence never means that work stopped or passed', () => {
  assert.match(brief([]).limit, /does not mean work has stopped/)
  assert.match(brief([{ name: 'Agent', status: 'unknown', since: null }]).limit, /unverifiable/)
  assert.match(brief([{ name: 'Agent', status: 'done', since: 1 }]).limit, /doesn’t prove/)
})
