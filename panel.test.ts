import { assert, hostError, mockHost, mount, test, type TestPanel } from 'orca/testing'
import * as panel from './panel'

const workspace = {
  workspaceId: 'identity:shop',
  displayName: 'Shop',
  branch: 'private-branch',
  terminals: [{ id: 'private-terminal', title: 'private-command' }]
}

function row(agent: string, state: string) {
  return {
    agent,
    state,
    stateStartedAt: 1700000000000,
    terminalId: 'private-terminal',
    title: 'private-prompt',
    sessionId: 'private-session',
    task: { title: 'private-task' }
  }
}

const change = {
  paneKey: 'private-pane',
  receivedAt: Date.now(),
  workspaceId: 'identity:shop',
  state: 'waiting' as const,
  title: 'private-title'
}

async function show(agents: unknown, context: unknown = workspace) {
  const host = mockHost({ results: { 'workspace.readContext': context, 'agents.list': agents } })
  return mount(panel, { host })
}

function heading(view: TestPanel, text: string) {
  assert.ok(view.find({ type: 'Heading', text }), JSON.stringify(view.summary()))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
}

const goal = { label: 'What do you want to do?' }
const message = { label: 'Message to copy' }

test('all seven goals provide editable advice and a check without sending or storing a draft', async () => {
  const view = await show({ agents: [] }, null)
  const count = view.host.calls.length
  for (const id of ['plan', 'repeat', 'feature', 'bug', 'quality', 'approval', 'review']) {
    await view.select(goal, id)
    const value = String(view.find(message)?.props.value)
    assert.ok(value.includes('Advice only.'))
    assert.equal(value.includes('private-example'), false)
    assert.ok(view.find({ type: 'Text', text: 'How to check the answer' }))
    await view.type(message, 'private-example', { replace: true })
    assert.equal(view.find(message)?.props.value, 'private-example')
  }
  await view.press({ text: 'Clear goal and draft' })
  assert.equal(view.find(message), null)
  assert.equal(view.host.calls.length, count)
  assert.deepEqual(view.persisted, { plugin: {}, workspace: {}, storage: {} })
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('draft survives status events but not a change of workspace, even with the same name', async () => {
  const view = await show({ agents: [row('claude', 'working')] })
  await view.select(goal, 'bug')
  await view.type(message, 'private-example', { replace: true })
  await view.emit('agent.status.changed', change)
  assert.equal(view.find(message)?.props.value, 'private-example')
  view.host.respond('workspace.readContext', { ...workspace, workspaceId: 'another' })
  await view.emit('agent.status.changed', change)
  assert.equal(view.find(message), null)
  assert.equal(JSON.stringify([view.tree(), view.host.calls]).includes('private-example'), false)
  await view.unmount()
})

test('shows first steps before any agent reports and opens help without calling Orca', async () => {
  for (const context of [null, workspace]) {
    const empty = await show({ agents: [] }, context)
    assert.ok(empty.find({ type: 'Text', text: /use its agent menu/ }))
    await empty.unmount()
  }
  const view = await show({ agents: [row('grok', 'waiting'), row('antigravity', 'working')] })
  heading(view, 'Grok needs you')
  assert.ok(view.find({ text: 'Antigravity' }))
  assert.equal(view.find({ type: 'Text', text: /use its agent menu/ }), null)
  const count = view.host.calls.length
  await view.toggle({ label: 'How do I open an agent?' })
  assert.ok(view.find({ type: 'Text', text: /Codex, Claude Code, Gemini, Antigravity, Grok/ }))
  assert.ok(view.find({ type: 'Text', text: /Choose Manual/ }))
  assert.ok(view.find({ type: 'Text', text: /New bot/ }))
  assert.equal(view.host.calls.length, count)
  await view.unmount()
})

test('puts decisions first, without treating a blocked agent as permission to proceed', async () => {
  const view = await show({
    agents: [row('codex', 'done'), row('claude', 'blocked'), row('pi', 'working')]
  })
  heading(view, 'Claude Code needs you')
  assert.ok(view.find({ text: /whether this is a question/ }))
  assert.deepEqual(
    view.findAll({ type: 'Badge' }).map((b) => b.text),
    ['Needs input', 'Check results', 'Working']
  )
  await view.unmount()
})

test('live changes trigger a focused read, never an answer or an inferred test result', async () => {
  const view = await show({ agents: [row('codex', 'working')] })
  heading(view, 'Codex is working')
  view.host.respond('agents.list', { agents: [row('codex', 'waiting'), row('claude', 'blocked')] })
  await view.emit('agent.status.changed', change)
  heading(view, '2 agents need you')
  view.host.respond('agents.list', { agents: [row('codex', 'done')] })
  await view.emit('agent.status.changed', { ...change, state: 'done' })
  heading(view, 'Review Codex’s work')
  assert.ok(view.find({ text: /doesn’t prove the change works/ }))
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('no selection reads no agents; folder workspaces need no Git branch', async () => {
  const view = await show({ agents: [] }, null)
  heading(view, 'Choose a workspace')
  assert.equal(view.host.callsOf('agents.list').length, 0)
  const folder = { workspaceId: 'folder:demo', displayName: 'My app', branch: '', terminals: [] }
  view.host.respond('workspace.readContext', folder)
  await view.emit('workspace.changed', { context: folder })
  heading(view, 'No agent updates yet')
  assert.ok(view.find({ text: 'My app' }))
  assert.ok(view.find({ text: /does not mean work has stopped/ }))
  await view.unmount()
})

test('private metadata, custom agent names and unrelated events never reach the briefing or any host call', async () => {
  const view = await show(
    { agents: [row('private-agent', 'waiting')] },
    { ...workspace, displayName: 'C:\\Users\\private-user\\shop' }
  )
  await view.emit('agent.status.changed', {
    ...change,
    workspaceId: 'private-other',
    state: 'done'
  })
  heading(view, 'Agent needs you')
  await view.toggle({ label: 'How do we know?' })
  assert.ok(view.find({ text: /doesn’t read conversations/ }))
  await view.press({ label: 'Refresh status' })
  assert.equal(/private-|C:\\Users/.test(JSON.stringify([view.tree(), view.host.calls])), false)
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
  assert.deepEqual(view.host.data(), { storage: {}, settings: {}, secrets: {} })
  assert.deepEqual(view.persisted, { plugin: {}, workspace: {}, storage: {} })
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('a lost connection removes advice, never reports an exit, and can recover', async () => {
  const view = await show({ agents: [row('codex', 'working')] })
  view.host.respond('agents.list', () => {
    throw hostError('timeout', 'private-error')
  })
  await view.emit('agent.status.changed', change)
  heading(view, 'Status is unverifiable')
  assert.equal(/private-error|Codex|exited|Check results/.test(JSON.stringify(view.tree())), false)
  view.host.respond('agents.list', { agents: [row('claude', 'working')] })
  await view.press({ text: 'Try again' })
  heading(view, 'Claude Code is working')
  await view.unmount()
})

test('permission and malformed responses fail closed without a fallback read', async () => {
  const view = await show(() => {
    throw hostError('capability_denied')
  })
  heading(view, 'Read access is missing')
  view.host.respond('agents.list', { agents: 'private-content' })
  await view.press({ text: 'Try again' })
  heading(view, 'Status is unverifiable')
  assert.equal(view.host.callsOf('agents.list').length, 2)
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('rejects a response if focus silently moves to an identically named workspace', async () => {
  let reads = 0
  const view = await show({ agents: [row('codex', 'waiting')] }, () => ({
    ...workspace,
    workspaceId: ++reads === 1 ? 'identity:first' : 'identity:second'
  }))
  heading(view, 'Status is unverifiable')
  assert.equal(view.find({ text: /Codex/ }), null)
  await view.unmount()
})

test('focus changes clear advice and discard a delayed response, even after switching back', async () => {
  const view = await show({ agents: [row('codex', 'working')] })
  let release!: (value: unknown) => void
  let started!: () => void
  const waiting = new Promise<void>((resolve) => {
    started = resolve
  })
  const held = new Promise((resolve) => {
    release = resolve
  })
  view.host.respond('agents.list', () => {
    started()
    return held
  })
  const first = view.emit('agent.status.changed', change)
  await waiting
  const second = view.emit('workspace.changed', { context: null })
  const third = view.emit('workspace.changed', { context: workspace })
  view.host.respond('agents.list', { agents: [row('claude', 'waiting')] })
  release({ agents: [row('codex', 'done')] })
  await Promise.all([first, second, third])
  await view.settled()
  heading(view, 'Claude Code needs you')
  assert.equal(view.find({ type: 'Text', text: /Codex/ }), null)
  assert.equal(view.host.callsOf('agents.list').length, 3)
  await view.unmount()
})

test('unidentified focus with no terminals is unverifiable, never assumed local', async () => {
  const view = await show(
    { agents: [row('codex', 'done')] },
    { displayName: 'Shop', branch: 'main', terminals: [] }
  )
  heading(view, 'Status is unverifiable')
  assert.equal(view.host.callsOf('agents.list').length, 0)
  await view.unmount()
})

test('uses matching terminal identities only for scope when Orca omits the workspace ID', async () => {
  const context = { ...workspace, workspaceId: undefined }
  const view = await show({ agents: [row('claude', 'working')] }, context)
  heading(view, 'Claude Code is working')
  let reads = 0
  view.host.respond('workspace.readContext', () => ({
    ...context,
    terminals: [{ id: String(++reads) }]
  }))
  await view.press({ label: 'Refresh status' })
  heading(view, 'Status is unverifiable')
  await view.unmount()
})

test('shows the oldest pending decision first and flags a potentially incomplete list', async () => {
  const agents = Array.from({ length: 48 }, () => row('codex', 'working'))
  agents.push(row('gemini', 'waiting'), {
    ...row('claude', 'blocked'),
    stateStartedAt: 1600000000000
  })
  const view = await show({ agents })
  heading(view, '2 agents need you')
  assert.ok(view.find({ text: /Open the waiting Claude Code/ }))
  assert.ok(view.find({ text: /up to 50 updates/ }))
  await view.unmount()
})

test('Orca rejects an unrecognized status before the panel can interpret it', async () => {
  const view = await show({ agents: [row('codex', 'unexpected'), row('claude', 'done')] })
  heading(view, 'Status is unverifiable')
  assert.equal(view.find({ text: /Check results/ }), null)
  await view.unmount()
})

test('status time is not the check time; a future time is not presented as fresh', async () => {
  const view = await show({
    agents: [{ ...row('codex', 'working'), stateStartedAt: Date.now() + 60000 }]
  })
  heading(view, 'Codex is working')
  assert.ok(view.find({ text: 'Time unknown' }))
  await view.unmount()
})
