import { assert, hostError, mockHost, test, type TestPanel } from 'orca/testing'
import { mountFull as mount } from './full-guide-fixture'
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

test('Mission Control keeps the linked task with the waiting chat after reordering', async () => {
  const a = { ...row('codex', 'working'), sessionId: 'private-a' }
  const b = { ...row('codex', 'working'), sessionId: 'private-b' }
  const view = await show({ agents: [a, b] })
  const count = view.host.calls.length
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Test checkout')
  await view.press({ text: 'Add feature' })
  await view.select({ label: 'Chat for Test checkout' }, '2')
  assert.ok(view.find({ type: 'Text', text: /Chat 2 is working.*Test checkout/ }))
  assert.equal(view.host.calls.length, count)
  view.host.respond('agents.list', { agents: [{ ...b, state: 'blocked' }, a] })
  await view.emit('agent.status.changed', change)
  assert.ok(view.find({ type: 'Text', text: /What to do next.*Chat 2/ }))
  assert.ok(view.find({ type: 'Text', text: 'Linked: Test checkout' }))
  assert.equal(JSON.stringify(view.host.calls).includes('Test checkout'), false)
  await view.unmount()
})

test('Mission Control prioritizes input and review, with more chats available locally', async () => {
  const view = await show({
    agents: [
      row('pi', 'working'),
      row('codex', 'done'),
      row('claude', 'blocked'),
      row('gemini', 'working')
    ]
  })
  heading(view, 'Mission Control')
  const count = view.host.calls.length
  assert.ok(view.find({ text: /1 waiting.*1 to review.*2 working/ }))
  assert.ok(view.find({ text: 'Task unknown. Check the original chat.' }))
  const badges = () => view.findAll({ type: 'Badge' }).map((b) => b.text)
  assert.deepEqual(badges(), ['Needs input', 'Check results', 'Working'])
  await view.toggle({ label: 'Show 1 more chat' })
  assert.equal(badges().length, 4)
  assert.equal(view.host.calls.length, count)
  await view.unmount()
})

test('private edits never change the stored board, lessons or notes; clearing requires confirmation', async () => {
  const view = await show({ agents: [] })
  const privacy = { label: 'Privacy and saving' }
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Ordinary work')
  await view.press({ text: 'Add feature' })
  await view.toggle({ label: 'Walk me through Orca' })
  await view.press({ text: 'Next step' })
  await view.toggle(privacy)
  const old = JSON.stringify(view.persisted)
  await view.press({ text: 'Start private session' })
  assert.equal(JSON.stringify(view.tree()).includes('Ordinary work'), false)
  await view.type({ label: 'New feature' }, 'Private work')
  await view.press({ text: 'Add feature' })
  await view.toggle({ label: 'Pick up later: Private work' })
  await view.type({ label: 'What I decided' }, 'Temporary decision')
  await view.press({ text: 'Next step' })
  await view.toggle({ label: 'Build Together · Preview' })
  await view.toggle({ label: 'Project memory' })
  await view.type({ label: 'Project goal' }, 'Private goal')
  assert.equal(JSON.stringify(view.persisted), old)
  await view.press({ text: 'Discard private session' })
  assert.ok(view.find({ text: 'Ordinary work' }))
  assert.equal(JSON.stringify(view.tree()).includes('Private work'), false)
  assert.equal(JSON.stringify(view.tree()).includes('Temporary decision'), false)
  await view.press({ text: 'Clear workspace data' })
  await view.press({ text: 'Cancel' })
  assert.equal(JSON.stringify(view.persisted), old)
  await view.press({ text: 'Clear workspace data' })
  await view.press({ text: 'Erase Guide data' })
  assert.equal(JSON.stringify(view.persisted).includes('Ordinary work'), false)
  assert.equal(JSON.stringify(view.tree()).includes('Ordinary work'), false)
  await view.unmount()
})

test('task notes resume after undo, never approve, and stay out of partner drafts', async () => {
  const view = await show({ agents: [] })
  const calls = view.host.calls.length
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Booking')
  await view.press({ text: 'Add feature' })
  const status = { label: 'My status for Booking' }
  await view.select(status, 'stuck')
  await view.toggle({ label: 'Pick up later: Booking' })
  await view.type({ label: 'What I decided' }, 'Guest checkout')
  await view.type({ label: 'What to check next' }, 'Try a phone')
  assert.equal(view.find(status)?.props.value, 'stuck')
  assert.ok(view.find({ type: 'Text', text: /review your decision/ }))
  await view.press({ text: 'Move to Building' })
  assert.equal(view.find(status)?.props.value, 'active')
  await view.toggle({ label: 'Build Together · Preview' })
  await view.type({ label: 'Shared goal' }, 'Launch')
  await view.select({ label: 'Booking' }, 'partner')
  await view.press({ text: 'Prepare handoff' })
  const draft = String(view.find({ label: 'Review before sharing' })?.props.value)
  assert.ok(draft.includes('Partner: Booking'))
  assert.equal(/Guest checkout|Try a phone/.test(draft), false)
  await view.press({ text: 'Remove from list' })
  assert.equal(view.host.calls.length, calls)
  const persisted = view.persisted
  await view.unmount()
  const host = mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  })
  const again = await mount(panel, { host, persisted })
  await again.toggle({ label: 'Edit features' })
  await again.press({ text: 'Undo removal' })
  assert.ok(again.find({ type: 'Text', text: 'Your decision: Guest checkout' }))
  assert.ok(again.find({ type: 'Text', text: 'Your next check: Try a phone' }))
  host.respond('agents.list', { agents: [row('codex', 'waiting')] })
  await again.emit('agent.status.changed', change)
  heading(again, 'Codex needs you')
  assert.equal(again.find({ type: 'Text', text: /Your next check:/ }), null)
  assert.equal(JSON.stringify(host.calls).includes('Guest checkout'), false)
  await again.unmount()
})

test('removal is recoverable after reopening with lesson and history intact', async () => {
  const view = await show({ agents: [] })
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Test booking')
  await view.press({ text: 'Add feature' })
  await view.toggle({ label: 'Pick up later: Test booking' })
  await view.type({ label: 'What to check next' }, 'Only in this workspace')
  await view.press({ text: 'Remove from list' })
  await view.toggle({ label: 'Walk me through Orca' })
  await view.select({ label: 'How should I explain it?' }, 'builder')
  await view.press({ text: 'Next step' })
  const persisted = view.persisted
  await view.unmount()
  const host = mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  })
  const again = await mount(panel, { host, persisted })
  await again.toggle({ label: 'Edit features' })
  await again.press({ text: 'Undo removal' })
  assert.ok(again.find({ text: 'Test booking' }))
  assert.ok(again.find({ type: 'Text', text: 'Your next check: Only in this workspace' }))
  await again.toggle({ label: 'Walk me through Orca' })
  assert.equal(again.find({ label: 'How should I explain it?' })?.props.value, 'builder')
  assert.equal(again.find({ label: 'Practice: build a signup form' })?.props.value, '1')
  await again.toggle({ label: 'Daily briefing' })
  assert.ok(again.find({ label: 'Checklist history' }))
  await again.unmount()
})

test('memory autosaves and restored notes require fresh consent for each handoff', async () => {
  const view = await show({ agents: [] })
  const together = { label: 'Build Together · Preview' }
  const memory = { label: 'Project memory' }
  const note = { type: 'Textarea' as const, label: 'Open questions' }
  const share = { type: 'Checkbox' as const, label: 'Open questions' }
  await view.toggle(together)
  await view.toggle(memory)
  await view.type(note, 'Which day?')
  await view.type({ type: 'Textarea', label: 'Decisions we made' }, 'Keep private')
  assert.ok(view.persisted.workspace.projectMemory)
  const persisted = view.persisted
  await view.unmount()
  const host = mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  })
  const again = await mount(panel, { host, persisted })
  const calls = host.calls.length
  await again.toggle({ label: 'Edit features' })
  await again.type({ label: 'New feature' }, 'Test')
  await again.press({ text: 'Add feature' })
  await again.toggle(together)
  await again.toggle(memory)
  assert.equal(again.find(note)?.props.value, 'Which day?')
  assert.equal(again.find(share)?.props.checked, false)
  await again.type({ label: 'Shared goal' }, 'Ship')
  await again.select({ label: 'Test' }, 'partner')
  await again.toggle(share)
  const make = { text: 'Prepare handoff' }
  const field = { label: 'Review before sharing' }
  await again.press(make)
  const draft = String(again.find(field)?.props.value)
  assert.ok(draft.includes('Which day?'))
  assert.equal(draft.includes('Keep private'), false)
  assert.equal(again.find(share)?.props.checked, false)
  await again.type(note, ' Updated')
  assert.equal(again.find(field), null)
  await again.press(make)
  assert.equal(String(again.find(field)?.props.value).includes('Which day?'), false)
  await again.press({ text: 'Clear project notes' })
  assert.equal(again.persisted.workspace.projectMemory, null)
  assert.equal(again.find(note)?.props.value, '')
  assert.equal(host.calls.length, calls)
  await again.unmount()
})

test('unexpected saved memory cannot be restored or displayed', async () => {
  const host = mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  })
  const view = await mount(panel, {
    host,
    persisted: { workspace: { projectMemory: { goal: 'private-invalid' } } }
  })
  await view.toggle({ label: 'Build Together · Preview' })
  await view.toggle({ label: 'Project memory' })
  assert.ok(view.find({ text: /Saved notes are unreadable/ }))
  assert.equal(view.find({ text: 'Restore notes' }), null)
  assert.equal(JSON.stringify(view.tree()).includes('private-invalid'), false)
  await view.unmount()
})

test('daily briefing resumes automatically and removes reopened wins', async () => {
  const view = await show({ agents: [] })
  heading(view, 'Mission Control')
  await view.toggle({ label: 'Daily briefing' })
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Try a booking')
  await view.press({ text: 'Add feature' })
  await view.select({ label: 'My status for Try a booking' }, 'done')
  assert.ok(view.find({ text: 'Today: Try a booking' }))
  const persisted = view.persisted
  await view.unmount()
  const host = mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  })
  const again = await mount(panel, { host, persisted })
  await again.toggle({ label: 'Daily briefing' })
  assert.ok(again.find({ text: /Current checklist/ }))
  assert.ok(again.find({ text: 'Today: Try a booking' }))
  await again.toggle({ label: 'Edit features' })
  await again.press({ text: 'Reopen' })
  assert.equal(again.find({ text: 'Today: Try a booking' }), null)
  assert.ok(again.find({ text: /as a customer before marking/ }))
  assert.equal(JSON.stringify(host.calls).includes('Try a booking'), false)
  await again.unmount()
})

test('an invalid saved status cannot become verified or display its title', async () => {
  const host = mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  })
  const view = await mount(panel, {
    host,
    persisted: { workspace: { checklist: [{ title: 'private-example', stage: 'bad' }] } }
  })
  await view.toggle({ label: 'Edit features' })
  assert.ok(view.find({ text: /Saved list unreadable/ }))
  assert.equal(view.find({ text: 'Restore checklist' }), null)
  assert.equal(JSON.stringify(view.tree()).includes('private-example'), false)
  await view.unmount()
})

test('automatically save task state without session or handoff data', async () => {
  const view = await show({ agents: [row('codex', 'working')] })
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Review booking')
  await view.press({ text: 'Add feature' })
  await view.select({ label: 'Chat for Review booking' }, '1')
  await view.toggle({ label: 'Build Together · Preview' })
  await view.select({ label: 'Review booking' }, 'partner')
  await view.type({ label: 'Shared goal' }, 'private-goal')
  await view.press({ text: 'Mark started' })
  assert.deepEqual(view.persisted.workspace.checklist, [
    { title: 'Review booking', stage: 'active', featureId: 1 }
  ])
  assert.equal(/private-|partner|slot/.test(JSON.stringify(view.persisted)), false)
  const persisted = view.persisted
  await view.unmount()
  const host = mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  })
  const again = await mount(panel, { host, persisted })
  await again.toggle({ label: 'Edit features' })
  assert.equal(again.find({ label: 'My status for Review booking' })?.props.value, 'active')
  assert.ok(again.find({ text: 'Review booking' }))
  await again.unmount()
})

test('only manual milestones advance the board and reopening clears success', async () => {
  const view = await show({ agents: [] })
  await view.toggle({ label: 'Edit features' })
  const count = view.host.calls.length
  const progress = () =>
    view
      .findAll({ type: 'Text', text: /^(To build|Building|Verified|Ready to test) · 1$/ })
      .map((n) => n.text)[0]
  const success = () => view.find({ type: 'Text', text: /You verified everything/ })
  assert.equal(progress(), undefined)
  await view.type({ label: 'New feature' }, 'Test booking')
  await view.press({ text: 'Add feature' })
  assert.equal(progress(), 'To build · 1')
  await view.press({ text: 'Mark started' })
  assert.equal(progress(), 'Building · 1')
  assert.equal(success(), null)
  await view.press({ type: 'Button', text: 'I verified it' })
  assert.equal(progress(), 'Verified · 1')
  assert.ok(success())
  await view.press({ text: 'Reopen' })
  assert.equal(progress(), 'Ready to test · 1')
  assert.equal(success(), null)
  assert.equal(view.host.calls.length, count)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('partner overlap and test plan are manual, temporary and removed from stale drafts', async () => {
  const view = await show({ agents: [] })
  const count = view.host.calls.length
  await view.toggle({ label: 'Edit features' })
  for (const title of ['Receipt', 'Payment']) {
    await view.type({ label: 'New feature' }, title)
    await view.press({ text: 'Add feature' })
  }
  await view.toggle({ label: 'Build Together · Preview' })
  await view.type({ label: 'Shared goal' }, 'Book a trip')
  await view.select({ label: 'Receipt' }, 'me')
  await view.select({ label: 'Payment' }, 'partner')
  await view.type({ label: 'Area for Receipt' }, 'Checkout')
  await view.type({ label: 'Area for Payment' }, ' checkout ')
  const warnings = () => view.findAll({ type: 'Text', text: /Possible overlap/ }).length
  assert.equal(warnings(), 2)
  await view.select({ label: 'Who will test it?' }, 'both')
  await view.type({ label: 'What should happen?' }, 'Only one confirmation')
  await view.press({ text: 'Prepare handoff' })
  const field = { label: 'Review before sharing' }
  const draft = String(view.find(field)?.props.value)
  assert.ok(draft.includes('Tester: Both of us'))
  assert.ok(draft.includes('Expected result: Only one confirmation'))
  assert.ok(draft.includes('Agree who edits first'))
  assert.equal(/Checkout|confirmation|partner/i.test(JSON.stringify(view.persisted)), false)
  await view.select({ label: 'My status for Payment' }, 'done')
  assert.equal(warnings(), 0)
  assert.equal(view.find(field), null)
  await view.select({ label: 'Payment' }, 'skip')
  await view.press({ text: 'Prepare handoff' })
  assert.equal(String(view.find(field)?.props.value).includes('Payment'), false)
  await view.select({ label: 'Receipt' }, 'skip')
  await view.select({ label: 'Receipt' }, 'me')
  assert.equal(view.find({ label: 'What should happen?' })?.props.value, '')
  assert.equal(view.host.calls.length, count)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('partner handoff includes only chosen tasks and never sends anything', async () => {
  const view = await show({ agents: [] })
  const count = view.host.calls.length
  await view.toggle({ label: 'Edit features' })
  for (const name of ['Private idea', 'Test booking']) {
    await view.type({ label: 'New feature' }, name)
    await view.press({ text: 'Add feature' })
  }
  await view.toggle({ label: 'Build Together · Preview' })
  await view.type({ label: 'Shared goal' }, 'Launch bookings')
  await view.select({ label: 'Test booking' }, 'partner')
  await view.press({ text: 'Prepare handoff' })
  const field = { label: 'Review before sharing' }
  const draft = String(view.find(field)?.props.value)
  assert.ok(draft.includes('Partner: Test booking'))
  assert.equal(draft.includes('Private idea'), false)
  await view.select({ label: 'Test booking' }, 'skip')
  assert.equal(view.find(field), null)
  assert.equal(view.host.calls.length, count)
  await view.unmount()
})

test('manual tasks hide on loss of access and resume after recovery', async () => {
  const view = await show({ agents: [] })
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Try booking')
  await view.press({ text: 'Add feature' })
  assert.ok(view.find({ text: 'Focus first: Try booking' }))
  await view.press({ text: 'Remove from list' })
  assert.equal(view.find({ text: /Try booking/ }), null)
  await view.type({ label: 'New feature' }, 'Check receipt')
  await view.press({ text: 'Add feature' })
  view.host.respond('agents.list', () => {
    throw hostError('timeout')
  })
  await view.emit('agent.status.changed', change)
  view.host.respond('agents.list', { agents: [] })
  await view.press({ text: 'Try again' })
  assert.ok(view.find({ text: /Check receipt/ }))
  await view.unmount()
})

test('a single chat can cover two manual tasks without verifying either or sending labels', async () => {
  const view = await show({ agents: [row('codex', 'working')] })
  const board = { label: 'Edit features' }
  await view.toggle(board)
  const count = view.host.calls.length
  for (const name of ['Checkout', 'Receipt']) {
    await view.type({ label: 'New feature' }, name)
    await view.press({ text: 'Add feature' })
    await view.select({ label: `Chat for ${name}` }, '1')
  }
  await view.select({ label: 'My status for Receipt' }, 'stuck')
  assert.ok(view.find({ text: 'Focus first: Receipt' }))
  assert.equal(view.host.calls.length, count)
  view.host.respond('agents.list', { agents: [row('codex', 'done')] })
  await view.emit('agent.status.changed', change)
  assert.equal(view.findAll({ type: 'Text', text: /finished, not verified/ }).length, 2)
  assert.equal(view.find({ label: 'My status for Receipt' })?.props.value, 'stuck')
  await view.select({ label: 'My status for Receipt' }, 'done')
  assert.ok(view.find({ text: 'Focus first: Checkout' }))
  assert.equal(JSON.stringify(view.host.calls).includes('Receipt'), false)
  const next = { ...workspace, workspaceId: 'another' }
  view.host.respond('workspace.readContext', next)
  await view.emit('workspace.changed', { context: next })
  assert.equal(JSON.stringify(view.tree()).includes('Receipt'), false)
  await view.unmount()
})

test('same-agent labels follow sessions, never list positions, and disappear on loss of identity', async () => {
  const a = { ...row('codex', 'working'), sessionId: 'private-a' }
  const b = { ...row('codex', 'working'), sessionId: 'private-b' }
  const view = await show({ agents: [a, b] })
  const fields = () => view.findAll({ type: 'Input' })
  const openLabels = async () => {
    if (!fields().length) {
      await view.toggle({ label: 'Name your chats' })
    }
  }
  await openLabels()
  assert.equal(fields().length, 2)
  await view.type(fields()[0], 'Booking form')
  await view.type(fields()[1], 'Test ideas')
  view.host.respond('agents.list', { agents: [a, { ...b, state: 'waiting' }] })
  await view.emit('agent.status.changed', change)
  assert.deepEqual(
    fields().map((x) => x.props.value),
    ['Test ideas', 'Booking form']
  )
  assert.ok(view.find({ type: 'Text', text: 'Your task: Test ideas' }))
  await view.press({ label: 'Refresh status' })
  await openLabels()
  assert.equal(fields()[0].props.value, 'Test ideas')
  assert.equal(JSON.stringify(view.host.calls).includes('Test ideas'), false)
  assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
  view.host.respond('agents.list', { agents: [a, a, { ...b, sessionId: null }] })
  await view.emit('agent.status.changed', change)
  assert.equal(fields().length, 0)
  view.host.respond('agents.list', { agents: [a, b] })
  await view.emit('agent.status.changed', change)
  await openLabels()
  assert.deepEqual(
    fields().map((x) => x.props.value),
    ['', '']
  )
  await view.type(fields()[0], 'One workspace only')
  const next = { ...workspace, workspaceId: 'new' }
  view.host.respond('workspace.readContext', next)
  await view.emit('workspace.changed', { context: next })
  await openLabels()
  assert.equal(fields()[0].props.value, '')
  assert.deepEqual(view.persisted, { plugin: {}, workspace: {}, storage: {} })
  await view.unmount()
})

test('coach starts with one model and teaches without sending or modifying edited drafts', async () => {
  const view = await show({ agents: [] })
  const count = view.host.calls.length
  await view.toggle({ label: 'Walk me through Orca' })
  assert.ok(view.find({ type: 'Text', text: /One model is enough/ }))
  assert.ok(view.find({ type: 'Text', text: /workbench/ }))
  await view.press({ text: 'Next step' })
  assert.ok(view.find({ type: 'Text', text: /Open one helper/ }))
  await view.select(goal, 'plan')
  assert.ok(String(view.find(message)?.props.value).includes('everyday words'))
  await view.type(message, 'My draft', { replace: true })
  await view.select({ label: 'My setup' }, 'two')
  await view.select({ label: 'How should I explain it?' }, 'advanced')
  await view.select({ label: 'Practice: build a signup form' }, '3')
  assert.ok(view.find({ type: 'Text', text: /second only/ }))
  assert.ok(view.find({ type: 'Text', text: /regression coverage/ }))
  assert.equal(view.find(message)?.props.value, 'My draft')
  await view.select(goal, 'quality')
  assert.ok(String(view.find(message)?.props.value).includes('second reviewer'))
  assert.equal(view.host.calls.length, count)
  await view.unmount()
})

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

test('first chat practice stays local and checking for agents keeps a draft in this workspace', async () => {
  const view = await show({ agents: [] })
  const help = { label: 'Try your first Codex chat' }
  const check = { text: 'Check for agents' }
  const count = view.host.calls.length
  await view.toggle(help)
  assert.ok(view.find({ text: /three ways to test a signup form/ }))
  assert.equal(view.host.calls.length, count)
  await view.select(goal, 'bug')
  await view.type(message, 'private-example', { replace: true })
  await view.press(check)
  heading(view, 'No agent updates yet')
  assert.equal(view.find(message)?.props.value, 'private-example')
  view.host.respond('agents.list', { agents: [row('codex', 'done')] })
  await view.press(check)
  heading(view, 'Review Codex’s work')
  assert.equal(view.find(help), null)
  assert.equal(view.find(check), null)
  assert.equal(view.find(message)?.props.value, 'private-example')
  assert.equal(view.host.callsOf('agents.list').length, 3)
  assert.equal(/private-example|signup form/.test(JSON.stringify(view.host.calls)), false)
  view.host.respond('agents.list', hostError('unavailable'))
  await view.press({ label: 'Refresh status' })
  heading(view, 'Status is unverifiable')
  view.host.respond('agents.list', { agents: [] })
  await view.press({ text: 'Try again' })
  assert.equal(view.find(message), null)
  await view.unmount()
})

test('shows first steps before any agent reports and opens help without calling Orca', async () => {
  const empty = await show({ agents: [] }, null)
  await empty.toggle({ label: 'How do I open an agent?' })
  assert.ok(empty.find({ type: 'Text', text: /use its agent menu/ }))
  await empty.unmount()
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

test('decision help is local, never assumes consent and disappears when work resumes', async () => {
  for (const state of ['waiting', 'blocked']) {
    const view = await show({ agents: [row('codex', state)] })
    const calls = view.host.calls.length
    const saved = JSON.stringify(view.persisted)
    const help = { label: 'Help me decide' }
    assert.equal(view.find({ type: 'Text', text: /leave the request unapproved/ }), null)
    await view.toggle(help)
    await view.toggle({ label: 'A choice between options' })
    assert.ok(view.find({ type: 'Text', text: /Explain the tradeoffs/ }))
    await view.toggle({ label: 'A request for permission' })
    assert.ok(view.find({ type: 'Text', text: /leave the request unapproved/ }))
    assert.ok(view.find({ type: 'Text', text: /This is not approval/ }))
    await view.toggle({ label: 'An error or unclear message' })
    assert.ok(view.find({ type: 'Text', text: /Don’t retry yet/ }))
    await view.toggle({ label: 'I’m not sure what it needs' })
    assert.ok(view.find({ type: 'Text', text: /What decision do you need/ }))
    assert.equal(view.host.calls.length, calls)
    assert.equal(JSON.stringify(view.persisted), saved)
    view.host.respond('agents.list', { agents: [row('codex', 'working')] })
    await view.emit('agent.status.changed', { ...change, state: 'working' })
    assert.equal(view.find(help), null)
    heading(view, 'Codex is working')
    await view.unmount()
  }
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

test('review guidance follows completion without sending messages or verifying tasks', async () => {
  const view = await show({ agents: [row('codex', 'working')] })
  const review = { label: 'How do I check the result?' }
  assert.equal(view.find(review), null)
  view.host.respond('agents.list', { agents: [row('codex', 'done')] })
  await view.emit('agent.status.changed', { ...change, state: 'done' })
  const count = view.host.calls.length
  const saved = JSON.stringify(view.persisted)
  await view.toggle(review)
  await view.toggle({ label: 'Advice or a plan' })
  assert.ok(view.find({ text: /Enter an invalid email/ }))
  await view.toggle({ label: 'A change to my app' })
  assert.ok(view.find({ text: /preview with test data/ }))
  await view.toggle({ label: 'Something went wrong or I’m unsure' })
  assert.ok(view.find({ text: /I expected/ }))
  assert.equal(view.host.calls.length, count)
  assert.equal(JSON.stringify(view.persisted), saved)
  view.host.respond('agents.list', { agents: [row('codex', 'working')] })
  await view.emit('agent.status.changed', { ...change, state: 'working' })
  assert.equal(view.find(review), null)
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
  await view.press({ text: 'Show full Guide' })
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
  const other = { ...change, workspaceId: 'private-other', state: 'done' as const }
  await view.emit('agent.status.changed', other)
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
