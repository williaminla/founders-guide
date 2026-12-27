import { test } from 'node:test'
import assert from 'node:assert/strict'
import { brief, dailyBrief, sharedAreas, canLink, focusTask } from './briefing.ts'

test('dependencies prevent circular choices and missing prerequisites never look ready', () => {
  const a = { featureId: 1, title: 'Accounts', stage: 'next' }
  const b = { featureId: 2, title: 'Profile', stage: 'next', requires: 1 }
  const c = { featureId: 3, title: 'Avatar', stage: 'next', requires: 2 }
  assert.equal(canLink([a, b, c], a, c), false)
  assert.equal(canLink([a, b, c], a, a), false)
  assert.equal(canLink([a, b, c], c, a), true)
  assert.equal(focusTask([c, b, a]), a)
  assert.equal(focusTask([c, b]), undefined)
  assert.match(dailyBrief([c, b], []).next, /Product Map/)
})

test('the briefing and mentor focus on a failed check before unrelated decisions', () => {
  const tasks = [
    { title: 'Pick a color', stage: 'stuck' },
    { title: 'Pay', stage: 'review', checks: { main: 'fail', mistake: 'pending' } }
  ]
  assert.equal(focusTask(tasks), tasks[1])
  assert.match(dailyBrief(tasks, []).next, /Pay.*failed step/)
  assert.match(dailyBrief(tasks, [{ name: 'Codex', status: 'waiting' }]).next, /waiting Codex/)
})

test('shared areas keep the first spelling and order across repeated assignments', () => {
  const tasks = [
    { owner: 'me', area: ' Checkout ' },
    { owner: 'partner', area: 'Account' },
    { owner: 'me', area: 'account' },
    { owner: 'partner', area: 'CHECKOUT' },
    { owner: 'partner', area: 'checkout' }
  ]
  assert.deepEqual(sharedAreas(tasks), ['Checkout', 'Account'])
})

test('different areas, single owners, shared decisions and missing labels do not flag overlap', () => {
  const tasks = [
    { owner: 'me', area: 'Cart' },
    { owner: 'me', area: 'cart' },
    { owner: 'partner', area: 'Cart page' },
    { owner: 'both', area: 'Cart' },
    { area: 'Cart' },
    { owner: 'partner' },
    { owner: 'me', area: ' ' },
    { owner: 'partner', area: ' ' }
  ]
  assert.deepEqual(sharedAreas(tasks), [])
})

test('local midnight moves verified work to yesterday without dating legacy tasks', () => {
  const tasks = [
    { title: 'Receipts', stage: 'done', verifiedDay: '2026-12-31' },
    { title: 'Old task', stage: 'done' }
  ]
  const before = dailyBrief(tasks, [], new Date(2026, 11, 31, 23, 59))
  const after = dailyBrief(tasks, [], new Date(2027, 0, 1, 0, 1))
  assert.equal(before.accomplished, 'Receipts')
  assert.equal(after.accomplished, '')
  assert.equal(after.yesterday, 'Receipts')
  assert.equal(after.other, 'Old task')
})

test('a waiting agent takes priority without hiding manual decisions or claiming completion', () => {
  const tasks = [
    { title: 'Checkout', stage: 'active' },
    { title: 'Pricing', stage: 'stuck' }
  ]
  const day = dailyBrief(tasks, [
    { name: 'Codex', status: 'blocked', since: 1 },
    { name: 'Agent', status: 'done', since: 2 }
  ])
  assert.match(day.next, /waiting Codex/)
  assert.match(day.blocked, /Pricing/)
  assert.equal(day.accomplished, '')
  assert.equal(day.unfinished, 'Checkout')
  assert.match(dailyBrief(tasks, []).next, /Pricing/)
})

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
