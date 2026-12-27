import { assert, mockHost, mount, test, type TestPanel } from 'orca/testing'
import type { SavedTask } from './feature-records'
import * as panel from './panel'

const project = { workspaceId: 'folder:shop', displayName: 'Shop', branch: '', terminals: [] }
const focus = { label: 'Coach me on' }
const check = { label: 'How will I test this?' }
const reveal = { type: 'Button', text: 'Show my check' }
const draft = { label: 'Message for your chat' }
const failed: SavedTask = {
  title: 'Restore cart',
  stage: 'review',
  checks: { main: 'fail', mistake: 'pending' },
  nextCheck: 'private-cart-check'
}
const shipping = {
  title: 'Calculate shipping',
  stage: 'review',
  nextCheck: 'private-shipping-check',
  decision: 'private-shipping-decision'
}
const editing = { title: 'Edit address', stage: 'active', nextCheck: 'private-address-check' }
const assigned = {
  agent: 'codex',
  terminalId: null,
  title: 'private-chat',
  state: 'working' as const,
  stateStartedAt: 123,
  sessionId: 'private-session',
  task: { title: editing.title }
}
const match = { label: 'Find a matching chat' }
const link = { text: 'Link for now' }
const unlink = { text: 'Unlink chat' }
type Session = Omit<typeof assigned, 'state' | 'sessionId' | 'task'> & {
  task: { title: string } | null
  state: 'waiting' | 'working' | 'done'
  sessionId: string | null
}
async function report(view: TestPanel, ...agents: Session[]) {
  view.host.respond('agents.list', { agents })
  await view.emit('agent.status.changed', {
    state: 'done',
    workspaceId: project.workspaceId,
    paneKey: 'private-pane',
    receivedAt: Date.now()
  })
}
async function compare(view: TestPanel) {
  await choose(view, editing.title)
  assert.equal(view.find(link), null)
  await view.toggle(match)
  await view.press({ text: 'Compare task names' })
}

async function open(...tasks: SavedTask[]) {
  const checklist = [failed, ...tasks]
  const host = mockHost({
    results: { 'workspace.readContext': project, 'agents.list': { agents: [] } }
  })
  const view = await mount(panel, { host, persisted: { workspace: { checklist } } })
  const before = JSON.stringify(view.persisted)
  const calls = host.calls.length
  async function finish(refreshes = 0) {
    assert.equal(JSON.stringify(view.persisted), before)
    const reads = host.calls.slice(calls)
    assert.deepEqual(
      reads.map(({ method }) => method),
      Array.from({ length: refreshes }, () => [
        'workspace.readContext',
        'agents.list',
        'workspace.readContext'
      ]).flat()
    )
    for (const { params } of reads) {
      assert.deepEqual(params, {})
    }
    assert.deepEqual(view.refusals, [])
    assert.deepEqual(view.errors, [])
    await view.unmount()
  }
  return { view, finish }
}

function choices(view: TestPanel) {
  return view.find(focus)?.props.options as { label: string; value: string }[]
}

async function choose(view: TestPanel, label: string) {
  const option = choices(view).find((o) => o.label === label)
  assert.ok(option, label)
  await view.select(focus, option.value)
  return option.value
}

test('coaching lists only open tasks and switching back to suggestions restores the failed check', async () => {
  const tasks = [
    shipping,
    editing,
    { title: 'Collect payments', stage: 'next' },
    { title: 'Invite friends', stage: 'idea' },
    { title: 'Choose a logo', stage: 'stuck' }
  ]
  const { view, finish } = await open(...tasks, { title: 'Create account', stage: 'done' })
  const options = choices(view)
  assert.deepEqual(
    options.find((o) => o.value === '0'),
    { label: 'Suggest for me', value: '0' }
  )
  assert.deepEqual(
    options
      .filter((o) => o.value !== '0')
      .map((o) => o.label)
      .sort(),
    [failed, ...tasks].map((t) => t.title).sort()
  )
  assert.equal(view.find(focus)?.props.value, '0')
  await choose(view, editing.title)
  assert.ok(view.find({ text: 'Continue building' }))
  await view.select(focus, '0')
  await view.press({ text: 'Test this step' })
  assert.equal(view.find(check)?.props.value, failed.nextCheck)
  assert.equal(view.find({ label: 'Your main check' })?.props.value, 'fail')
  await finish()
})

test('showing the selected check is opt-in and never adds private notes to a test draft', async () => {
  const { view, finish } = await open(shipping, editing)
  await choose(view, shipping.title)
  assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
  await view.press(reveal)
  assert.ok(view.find({ text: /private-shipping-check/ }))
  assert.equal(
    /private-cart|private-address|private-shipping-decision/.test(JSON.stringify(view.tree())),
    false
  )
  await choose(view, editing.title)
  assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
  await choose(view, shipping.title)
  await view.press({ text: 'Test this step' })
  assert.equal(view.find(check)?.props.value, shipping.nextCheck)
  await view.press({ text: 'Draft a test request' })
  const message = String(view.find(draft)?.props.value)
  assert.ok(message.includes(shipping.title))
  assert.equal(/private-|Restore cart/.test(message), false)
  await finish()
})

test('coach follows the chosen dependency chain to the first unverified step', async () => {
  for (const stage of ['review', 'active', 'next', 'done']) {
    const { view, finish } = await open(
      { ...shipping, featureId: 80, requires: 42 },
      { ...editing, featureId: 42, requires: 17 },
      { title: 'Find address', stage, featureId: 17, nextCheck: 'private-lookup-check' }
    )
    await choose(view, shipping.title)
    await view.press({ text: stage === 'review' ? 'Test this step' : 'Continue building' })
    assert.equal(
      view.find(check)?.props.value,
      stage === 'done' ? editing.nextCheck : 'private-lookup-check'
    )
    await finish()
  }
})

test('a missing or circular prerequisite opens the board instead of suggesting unrelated work', async () => {
  for (const requires of [99, 80]) {
    const { view, finish } = await open(
      { ...shipping, featureId: 80, requires: 42 },
      { ...editing, featureId: 42, requires }
    )
    await choose(view, shipping.title)
    assert.equal(view.find({ text: 'Test this step' }), null)
    assert.equal(view.find({ text: 'Continue building' }), null)
    await view.press({ text: 'Show my board' })
    assert.ok(view.find({ type: 'Heading', text: 'Build Board' }))
    await finish()
  }
})

test('a waiting chat interrupts coaching without losing the task or copying notes into its reply', async () => {
  const { view, finish } = await open(shipping, editing)
  const selected = await choose(view, editing.title)
  async function status(state: 'waiting' | 'working') {
    const agent = { agent: 'codex', state, stateStartedAt: 123, terminalId: null, title: null }
    view.host.respond('agents.list', { agents: [agent] })
    await view.emit('agent.status.changed', {
      state,
      workspaceId: project.workspaceId,
      paneKey: 'sample',
      receivedAt: Date.now()
    })
  }
  await status('waiting')
  assert.equal(view.find({ text: 'Continue building' }), null)
  await view.press({ text: 'Help me reply' })
  const message = String(view.find(draft)?.props.value)
  assert.match(message, /not approval/i)
  assert.equal(/private-|Edit address|Restore cart/.test(message), false)
  await view.press({ text: 'Discard draft' })
  await status('working')
  assert.equal(view.find(focus)?.props.value, selected)
  await view.press({ text: 'Continue building' })
  assert.equal(view.find(check)?.props.value, editing.nextCheck)
  await finish(2)
})

test('matching requires a choice and confirmation, never follows a different session, and never verifies', async () => {
  const { view, finish } = await open(editing)
  const unrelated = {
    ...assigned,
    sessionId: 'private-2',
    state: 'done' as const,
    task: { title: 'private-task' }
  }
  await report(view, assigned, unrelated)
  await compare(view)
  assert.ok(view.find(link))
  assert.equal(view.find({ text: /chat you linked/ }), null)
  await view.press(link)
  assert.ok(view.find({ text: /chat you linked to “Edit address” is working/ }))
  await report(view, unrelated, assigned)
  assert.ok(view.find(unlink))
  assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
  await report(view, { ...assigned, state: 'done', stateStartedAt: 456 })
  assert.ok(view.find({ text: /chat you linked to “Edit address” reports done/ }))
  assert.ok(view.find({ text: 'Continue building' }))
  await report(view, { ...assigned, sessionId: 'private-3' })
  assert.equal(view.find(unlink), null)
  assert.equal(view.find(link), null)
  assert.ok(view.find(match))
  await finish(5)
})

test('a task change drops an accepted link and never reveals the new assignment', async () => {
  const { view, finish } = await open(editing)
  await report(view, assigned)
  await compare(view)
  await view.press(link)
  await report(view, { ...assigned, task: { title: 'private-next' } })
  assert.equal(view.find(unlink), null)
  assert.ok(view.find({ text: /can’t confirm the same chat and task/ }))
  assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
  await finish(3)
})

test('a lost link does not overwrite a draft or authorize a new match', async () => {
  const { view, finish } = await open(editing)
  await report(view, assigned)
  await compare(view)
  await view.press(link)
  await view.type({ label: 'What would you like to build next?' }, 'Help me fix this bug', {
    submit: true
  })
  await view.type(draft, 'Keep my own draft', { replace: true })
  await report(view)
  assert.equal(view.find(draft)?.props.value, 'Keep my own draft')
  await view.press({ text: 'Discard draft' })
  await view.press({ text: 'Clear' })
  assert.ok(view.find({ text: /can’t confirm the same chat and task/ }))
  await report(view, assigned)
  assert.equal(view.find(link), null)
  assert.equal(view.find(unlink), null)
  await finish(4)
})

test('asking to keep building resumes the chosen task, not an unrelated failed review', async () => {
  const { view, finish } = await open(editing)
  await choose(view, editing.title)
  await view.type({ label: 'What would you like to build next?' }, 'Please keep building.', {
    submit: true
  })
  assert.equal(view.find(draft), null)
  await view.press({ text: 'Continue building' })
  assert.equal(view.find(check)?.props.value, editing.nextCheck)
  await finish()
})

test('a manual link on another feature takes priority over a name match', async () => {
  const { view, finish } = await open(editing, shipping)
  await report(view, assigned)
  await view.press({ text: 'Show full Guide' })
  await view.toggle({ label: 'Edit features' })
  await view.select({ label: 'Chat for Calculate shipping' }, '1')
  await view.press({ text: 'Back to simple view' })
  await compare(view)
  assert.equal(view.find(link), null)
  await choose(view, shipping.title)
  assert.ok(view.find({ text: /Linked: Codex/ }))
  assert.equal(view.find(unlink), null)
  await finish(2)
})

test('unlinking a confirmed match switches back to board coaching and stops comparison', async () => {
  const { view, finish } = await open(editing)
  await report(view, assigned)
  await compare(view)
  await view.press(link)
  await view.press(unlink)
  await report(view, assigned)
  assert.ok(view.find(match))
  assert.equal(view.find(link), null)
  assert.equal(view.find({ text: /chat you linked/ }), null)
  await finish(3)
})

test('partial names, chat titles, missing identities, duplicates and untrusted times never offer links', async () => {
  const other = { ...assigned, sessionId: 'private-other' }
  for (const rows of [
    [assigned, other],
    [assigned, { ...assigned, task: { title: 'private-task' } }],
    [{ ...assigned, sessionId: null }],
    [{ ...assigned, title: editing.title, task: null }],
    [{ ...assigned, stateStartedAt: Date.now() + 60000 }],
    [{ ...assigned, title: editing.title, task: { title: `${editing.title} private-task` } }]
  ]) {
    const { view, finish } = await open(editing)
    await report(view, ...rows)
    assert.ok(view.find(focus))
    await compare(view)
    assert.ok(view.find({ text: /No single match/ }))
    const manual = rows[0].sessionId !== null && rows[0].sessionId !== rows[1]?.sessionId
    assert.equal(!!view.find({ text: /To choose a chat yourself/ }), manual)
    assert.equal(view.find(link), null)
    assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
    await view.press({ text: 'Stop matching' })
    assert.ok(view.find(match))
    await finish(2)
  }
})

test('focused coaching asks only for the remaining check and waits for explicit verification', async () => {
  for (const mistake of ['pending', 'pass', 'skip'] as const) {
    const { view, finish } = await open({ ...shipping, checks: { main: 'pass', mistake } })
    await choose(view, shipping.title)
    assert.ok(
      view.find({
        text: mistake === 'pending' ? /Now try one common mistake/ : /If you tested this version/
      })
    )
    assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
    await view.press({ text: 'Test this step' })
    assert.equal(view.find({ label: 'One common mistake' })?.props.value, mistake)
    await finish()
  }
})

test('changing project forgets the coaching selection and the revealed check even on return', async () => {
  const { view, finish } = await open(shipping, editing)
  await choose(view, shipping.title)
  await view.press(reveal)
  const other = { ...project, workspaceId: 'folder:another-shop' }
  for (const context of [other, project]) {
    view.host.respond('workspace.readContext', context)
    await view.emit('workspace.changed', { context })
    assert.equal(JSON.stringify(view.tree()).includes('private-'), false)
    if (context === other) {
      assert.equal(JSON.stringify(view.tree()).includes(shipping.title), false)
    }
  }
  assert.equal(view.find(focus)?.props.value, '0')
  await view.press({ text: 'Test this step' })
  assert.equal(view.find(check)?.props.value, failed.nextCheck)
  await finish(2)
})

test('switching projects cancels matching even when both report identical session and task names', async () => {
  const { view, finish } = await open(editing)
  await report(view, assigned)
  await compare(view)
  await view.press(link)
  assert.ok(view.find(unlink))
  for (const context of [{ ...project, workspaceId: 'folder:another-shop' }, project]) {
    view.host.respond('workspace.readContext', context)
    await view.emit('workspace.changed', { context })
    assert.equal(view.find(unlink), null)
    assert.equal(view.find(link), null)
  }
  await choose(view, editing.title)
  assert.ok(view.find(match))
  assert.equal(view.find({ text: /chat you linked/ }), null)
  await finish(4)
})
