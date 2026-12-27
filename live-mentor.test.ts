import { assert, hostError, mockHost, mount, test, type TestPanel } from 'orca/testing'
import type { SavedTask } from './feature-records'
import * as panel from './panel'

const project = {
  workspaceId: 'folder:private-shop',
  displayName: 'C:\\Users\\private-user\\Shop',
  branch: 'private-branch',
  terminals: [{ id: 'private-terminal', title: 'private-command' }]
}
const event = {
  workspaceId: project.workspaceId,
  paneKey: 'private-pane',
  title: 'private-event-title',
  state: 'waiting' as const,
  receivedAt: Date.now()
}
const field = { label: 'What would you like to build next?' }
const draft = { label: 'Message for your chat' }
const failed: SavedTask = {
  title: 'Restore cart',
  stage: 'review',
  nextCheck: 'Reopen the shop and find the same items.',
  checks: { main: 'fail', mistake: 'pending' }
}

function agent(state: string, name = 'codex') {
  return {
    agent: name,
    state,
    stateStartedAt: 123,
    terminalId: 'private-terminal',
    sessionId: 'private-session',
    title: 'private-prompt',
    task: { title: 'private-task' }
  }
}

async function open(agents: ReturnType<typeof agent>[], checklist: SavedTask[] = []) {
  const host = mockHost({
    results: { 'workspace.readContext': project, 'agents.list': { agents } }
  })
  const workspace = checklist.length ? { checklist } : {}
  const view = await mount(panel, { host, persisted: { workspace } })
  assert.deepEqual(view.persisted, { workspace, plugin: {}, storage: {} })
  return view
}

function home(view: TestPanel, action?: string) {
  assert.ok(view.find({ text: /Live Mentor/ }))
  const primary = view
    .findAll({ type: 'Button' })
    .filter(({ props }) => !props.variant || props.variant === 'solid')
  assert.equal(primary.length, 1)
  if (action) {
    assert.equal(primary[0].text, action)
  }
  assert.equal(view.find(draft), null)
  assert.equal(/private-|C:\\Users/.test(JSON.stringify(view.tree())), false)
}

async function refresh(view: TestPanel, state: string) {
  const before = view.host.calls.length
  view.host.respond('agents.list', { agents: [agent(state)] })
  await view.emit('agent.status.changed', event)
  assert.deepEqual(
    view.host.calls.slice(before).map(({ method }) => method),
    ['workspace.readContext', 'agents.list', 'workspace.readContext']
  )
}

async function finish(view: TestPanel, before: string) {
  assert.equal(JSON.stringify(view.persisted), before)
  assert.deepEqual(view.host.data(), { storage: {}, settings: {}, secrets: {} })
  for (const { method, params } of view.host.calls) {
    if (method === 'events.subscribe') {
      assert.ok(
        ['workspace.changed', 'agent.status.changed'].includes((params as { event: string }).event)
      )
    } else {
      assert.ok(method === 'workspace.readContext' || method === 'agents.list', method)
      assert.deepEqual(params, {})
    }
  }
  assert.deepEqual(view.refusals, [])
  assert.deepEqual(view.errors, [])
  await view.unmount()
}

test('Live Mentor follows the focused project, not the status or private title in the event', async () => {
  const view = await open([agent('working')])
  const before = JSON.stringify(view.persisted)
  home(view)
  assert.ok(view.find({ text: /Codex is working/ }))
  await refresh(view, 'done')
  home(view, 'Help me test it')
  assert.equal(view.find({ text: 'Help me reply' }), null)
  await refresh(view, 'working')
  home(view)
  assert.ok(view.find({ text: /Codex is working/ }))
  await finish(view, before)
})

test('only a request for input takes precedence over a failed test and other finished work', async () => {
  for (const state of ['waiting', 'blocked']) {
    const view = await open([agent('done', 'claude'), agent(state)], [failed])
    const before = JSON.stringify(view.persisted)
    const calls = view.host.calls.length
    home(view, 'Help me reply')
    assert.ok(view.find({ text: /Codex needs you/ }))
    assert.equal(view.find({ text: 'Test this step' }), null)
    await view.press({ text: 'Help me reply' })
    const message = String(view.find(draft)?.props.value)
    assert.match(message, /not approval/i)
    assert.equal(/private-|Restore cart|Reopen the shop/.test(message), false)
    assert.equal(view.host.calls.length, calls)
    await finish(view, before)
  }
})

test('an unrecognized status is unverifiable, not proof that work finished', async () => {
  const view = await open([agent('unknown')])
  assert.ok(view.find({ text: /unverifiable/i }))
  assert.equal(view.find({ text: 'Help me test it' }), null)
  assert.equal(view.find({ text: 'Codex is working' }), null)
  assert.equal(/private-|C:\\Users/.test(JSON.stringify(view.tree())), false)
  await finish(view, JSON.stringify(view.persisted))
})

test('live updates never interrupt a question or replace an edited draft in the same project', async () => {
  const view = await open([agent('working')])
  const before = JSON.stringify(view.persisted)
  const question = 'Add a signup form'
  const edit = 'Ask me which fields are required first.'
  await view.type(field, question)
  await refresh(view, 'blocked')
  assert.equal(view.find(field)?.props.value, question)
  assert.equal(view.find(draft), null)
  await view.submit(field)
  await view.type(draft, edit, { replace: true })
  const renamed = { ...project, terminals: [{ id: 'private-terminal', title: 'New title' }] }
  view.host.respond('workspace.readContext', renamed)
  await view.emit('workspace.changed', { context: renamed })
  await refresh(view, 'done')
  assert.equal(view.find(draft)?.props.value, edit)
  await finish(view, before)
})

test('the last change requires one continuous identity and increasing status times', async () => {
  const a = agent('working')
  const b = { ...a, sessionId: 'private-second' }
  const view = await open([a, b])
  const before = JSON.stringify(view.persisted)
  const waiting = { ...b, state: 'waiting', stateStartedAt: 456 }
  const arrow = { text: /working → waiting/ }
  view.host.respond('agents.list', { agents: [waiting, a] })
  await view.emit('agent.status.changed', event)
  assert.ok(view.find(arrow))
  assert.ok(view.find({ text: /More than one Codex/ }))
  await view.emit('agent.status.changed', event)
  assert.ok(view.find(arrow))
  await view.toggle({ label: 'Why this step?' })
  assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
  view.host.respond('agents.list', { agents: [a, waiting, waiting] })
  await view.emit('agent.status.changed', event)
  assert.equal(view.find(arrow), null)
  view.host.respond('agents.list', { agents: [waiting] })
  await view.emit('agent.status.changed', event)
  assert.equal(view.find(arrow), null)
  view.host.respond('agents.list', () => {
    throw hostError('unavailable')
  })
  await view.emit('agent.status.changed', event)
  assert.equal(view.find({ text: 'Live Mentor' }), null)
  view.host.respond('agents.list', { agents: [{ ...b, stateStartedAt: 789 }] })
  await view.press({ text: 'Try again' })
  assert.equal(view.find({ text: /waiting → working/ }), null)
  home(view)
  await finish(view, before)
})

test('a late waiting event cannot bring the old project back into the new one', async () => {
  const view = await open([agent('waiting')], [failed])
  const before = JSON.stringify(view.persisted)
  await view.press({ text: 'Help me reply' })
  await view.type(draft, 'Old project note', { replace: true })
  const context = { ...project, workspaceId: 'folder:other', displayName: 'New shop' }
  view.host.respond('workspace.readContext', context)
  view.host.respond('agents.list', { agents: [agent('working', 'claude')] })
  await view.emit('workspace.changed', { context })
  await view.emit('agent.status.changed', event)
  home(view)
  assert.ok(view.find({ text: 'New shop' }))
  assert.ok(view.find({ text: /Claude Code is working/ }))
  assert.equal(
    /Old project note|Restore cart|Codex needs you/.test(JSON.stringify(view.tree())),
    false
  )
  await finish(view, before)
})

test('Live Mentor explains the source, changes coaching depth, and saves only the preference', async () => {
  const view = await open([])
  home(view, 'Try a sample goal')
  const style = { label: 'Coaching style' }
  const why = { label: 'Why this step?' }
  const calls = view.host.calls.length
  await view.toggle(why)
  assert.ok(view.find({ text: /can’t see your screen/ }))
  assert.equal(view.find(style)?.props.value, 'simple')
  await view.select(style, 'teach')
  assert.ok(view.find({ type: 'Box', text: /A result you can see/ }))
  await view.select(style, 'brief')
  assert.ok(view.find({ text: 'Type a goal below.' }))
  assert.equal(view.find({ type: 'Box', text: /A result you can see/ }), null)
  assert.equal(view.host.calls.length, calls)
  const saved = view.persisted
  assert.deepEqual(Object.keys(saved.workspace), ['learning'])
  await view.unmount()
  const restored = await mount(panel, {
    host: mockHost({
      results: { 'workspace.readContext': project, 'agents.list': { agents: [] } }
    }),
    persisted: saved
  })
  await restored.toggle(why)
  assert.equal(restored.find(style)?.props.value, 'brief')
  await finish(restored, JSON.stringify(saved))
})

test('Ask answers live status questions with a local recommendation and no generated message', async () => {
  const view = await open([agent('waiting')])
  const before = JSON.stringify(view.persisted)
  const calls = view.host.calls.length
  for (const q of [
    'What’s happening right now?',
    'What is Codex doing?',
    'What is the most productive next step?'
  ]) {
    await view.type(field, q, { replace: true, submit: true })
    home(view, 'Help me reply')
    assert.ok(view.find({ text: /Activity Center/ }))
  }
  assert.equal(view.host.calls.length, calls)
  await finish(view, before)
})

test('a failed review opens the exact task before routine tests or decisions, without clearing it', async () => {
  const view = await open(
    [],
    [
      { title: 'Browse products', stage: 'review' },
      { title: 'Choose a logo', stage: 'stuck' },
      failed
    ]
  )
  const before = JSON.stringify(view.persisted)
  const calls = view.host.calls.length
  home(view, 'Test this step')
  assert.ok(view.find({ text: /Restore cart/ }))
  await view.press({ text: 'Test this step' })
  assert.equal(view.find({ label: 'How will I test this?' })?.props.value, failed.nextCheck)
  assert.equal(view.find({ label: 'Your main check' })?.props.value, 'fail')
  assert.ok(view.find({ text: 'Guide my retest' }))
  assert.equal(view.host.calls.length, calls)
  await finish(view, before)
})

test('a failed check waits until its prerequisite is verified', async () => {
  for (const ready of [false, true]) {
    const view = await open(
      [],
      [
        { title: 'Browse products', stage: 'review', nextCheck: 'Open the store.' },
        { ...failed, featureId: 2, requires: 1 },
        { title: 'Load the store', stage: ready ? 'done' : 'active', featureId: 1 }
      ]
    )
    const before = JSON.stringify(view.persisted)
    home(view, 'Test this step')
    assert.ok(view.find({ text: ready ? /Restore cart/ : /Browse products/ }))
    await view.press({ text: 'Test this step' })
    assert.equal(
      view.find({ label: 'How will I test this?' })?.props.value,
      ready ? failed.nextCheck : 'Open the store.'
    )
    await finish(view, before)
  }
})

test('a working chat is attached to a task only after a manual link, and never added to drafts', async () => {
  const view = await open([agent('working')], [{ title: 'Save a card', stage: 'active' }])
  const before = JSON.stringify(view.persisted)
  assert.equal(view.find({ text: /chat you linked/ }), null)
  await view.press({ text: 'Show full Guide' })
  await view.toggle({ label: 'Edit features' })
  await view.select({ label: 'Chat for Save a card' }, '1')
  await view.press({ text: 'Back to simple view' })
  assert.ok(view.find({ text: /chat you linked to “Save a card” is working/ }))
  await refresh(view, 'waiting')
  assert.ok(view.find({ text: /You linked this chat to “Save a card”/ }))
  await view.press({ text: 'Help me reply' })
  assert.equal(String(view.find(draft)?.props.value).includes('Save a card'), false)
  await finish(view, before)
})
