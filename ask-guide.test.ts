import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'

const field = { label: 'What would you like to build next?' }
const workspace = {
  workspaceId: 'folder:sample',
  displayName: 'My project',
  branch: '',
  terminals: []
}
function open(selected = true) {
  return mount(panel, {
    host: mockHost({
      results: {
        'workspace.readContext': selected ? workspace : null,
        'agents.list': {
          agents: [
            {
              agent: 'codex',
              state: 'working',
              stateStartedAt: 123,
              terminalId: null,
              sessionId: 'private-session',
              title: 'private-title'
            }
          ]
        }
      }
    })
  })
}
test('Ask offers a choice of failed tasks, never guesses which fix worked', async () => {
  const v = await mount(panel, {
    host: mockHost({
      results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
    }),
    persisted: {
      workspace: {
        checklist: [
          { title: 'Signup', stage: 'active', checks: { main: 'fail', mistake: 'pending' } },
          {
            title: 'Welcome email',
            stage: 'review',
            nextCheck: 'private-check',
            checks: { main: 'pass', mistake: 'fail' }
          },
          { title: 'New idea', stage: 'idea' }
        ]
      }
    }
  })
  const calls = v.host.calls.length
  const before = JSON.stringify(v.persisted)
  for (const q of ['Did the fix actually work?', 'How do I retest?', 'Is it fixed?']) {
    await v.type(field, q, { replace: true, submit: true })
    assert.ok(v.find({ text: 'Check the fix yourself' }), q)
    assert.ok(v.find({ type: 'Button', text: 'Signup' }))
    assert.equal(v.find({ text: 'New idea' }), null)
    assert.equal(v.find({ label: 'Message for your chat' }), null)
    assert.equal(JSON.stringify(v.tree()).includes('private-check'), false)
  }
  await v.press({ text: 'Welcome email' })
  await v.press({ text: 'Guide my retest' })
  assert.ok(v.find({ text: 'What happened this time?' }))
  assert.equal(v.host.calls.length, calls)
  assert.equal(JSON.stringify(v.persisted), before)
  await v.unmount()
})

test('retest distinguishes a disconnected project from a board without failed checks', async () => {
  for (const selected of [false, true]) {
    const v = await open(selected)
    const calls = v.host.calls.length
    await v.type(field, 'Did the fix actually work?', { submit: true })
    assert.ok(v.find({ text: selected ? /No failed check/ : /Open your project in Orca/ }))
    assert.equal(v.find({ text: 'Which task are you checking?' }), null)
    assert.equal(v.host.calls.length, calls)
    await v.unmount()
  }
})

test('Ask routes only on request, clarifies and never saves or sends', async () => {
  const v = await open()
  const calls = v.host.calls.length
  const before = JSON.stringify(v.persisted)
  assert.ok(v.find({ text: 'Ask Founder’s Guide' }))
  assert.equal(v.find({ text: 'Practice the clicks' }), null)
  assert.equal(v.find({ label: 'My mission' }), null)
  const draft = { label: 'Message for your chat' }
  await v.press({ text: 'Continue where I left off' })
  assert.match(String(v.find(draft)?.props.value), /What already works/)
  await v.press({ text: 'Discard draft' })
  for (const [question, expected] of [
    ['I want to continue building and make this easier for first-time users.', /first-time user/],
    ['Keep building Founder’s Guide', /unfinished/],
    ['How do I fix the bug?', /reproduce/],
    ['Should we add a button?', /Compare two options/],
    ['Can we change the sign-up button?', /smallest useful version/],
    ['Review the result', /preview/],
    ['Improve the layout', /first-time user/],
    ['Something else', /smallest useful version/]
  ] as const) {
    await v.type(field, question, { replace: true })
    assert.equal(v.find(draft), null)
    await v.press({ text: 'Help me with this' })
    const msg = String(v.find(draft)?.props.value)
    assert.ok(msg.includes(question), question)
    assert.match(msg, expected)
    assert.equal(v.find({ text: /Bots →|Guide Builder/ }), null)
    await v.type(draft, 'My edits', { replace: true })
    await v.press({ text: 'What should I check?' })
    assert.equal(v.find(draft)?.props.value, 'My edits')
    await v.press({ text: 'I’m still stuck' })
    assert.ok(v.find({ text: /Show me just the first click/ }))
    await v.press({ text: 'Discard draft' })
    assert.equal(v.find(field)?.props.value, question)
    assert.equal(v.find(draft), null)
  }
  for (const [question, expected] of [
    ['Where is the chat to work on Founder’s Guide?', /already there/],
    ['Which chat should I go into to ask how to implement this?', /already there/],
    ['Which chat did we use to discuss the bug?', /already there/],
    ['Where did we discuss fixing signup?', /already there/],
    ['What is an agent?', /One ordinary chat is enough/],
    ['How do I open a fresh Codex chat?', /Chat instead of CLI/],
    ['Where am I?', /My project.*sidebar/]
  ] as const) {
    await v.type(field, question, { replace: true, submit: true })
    assert.ok(v.find({ text: expected }), question)
  }
  await v.press({ text: 'Clear' })
  assert.equal(v.find(field)?.props.value, '')
  assert.equal(JSON.stringify(v.persisted), before)
  assert.equal(v.host.calls.length, calls)
  assert.equal(JSON.stringify(v.tree()).includes('private-'), false)
  assert.deepEqual(v.errors, [])
  await v.unmount()
})
test('prepare for drag is reversible, temporary and never sends or adds context', async () => {
  const v = await open()
  const calls = v.host.calls.length
  const prior = JSON.stringify(v.persisted)
  const ready = { text: 'Get ready to drag' }
  const draft = { label: 'Message for your chat' }
  await v.type(field, 'Add a signup form', { submit: true })
  for (const value of ['  ', 'token=sample', 'C:\\Users\\demo', 'Check /home/sample']) {
    await v.type(draft, value, { replace: true })
    assert.ok(v.find(ready)?.disabled)
    assert.equal(v.find({ text: 'Edit draft' }), null)
  }
  const edited = 'Show me where to click.\n\nUse sample data.'
  await v.type(draft, edited, { replace: true })
  assert.equal(v.find({ text: /Drag the highlighted/ }), null)
  await v.press(ready)
  assert.equal(v.find(draft)?.props.value, edited)
  assert.ok(v.find({ text: /Never drop into a terminal/ }))
  await v.toggle({ label: 'Can’t drag?' })
  assert.ok(v.find({ text: /I can’t see where it landed/ }))
  await v.press({ text: 'Edit draft' })
  assert.equal(v.find(draft)?.props.value, edited)
  await v.type(draft, ' More')
  await v.press(ready)
  assert.equal(v.find(draft)?.props.value, `${edited} More`)
  await v.press({ text: 'Discard draft' })
  assert.equal(v.find(draft), null)
  assert.equal(JSON.stringify(v.persisted), prior)
  assert.equal(v.host.calls.length, calls)
  assert.deepEqual(v.errors, [])
  await v.unmount()
})

test('a new goal can start a board task after explicit review without saving the chat draft', async () => {
  const v = await open()
  const before = JSON.stringify(v.persisted)
  const calls = v.host.calls.length
  const goal = 'Help new users sign up'
  const draft = { label: 'Message for your chat' }
  await v.type(field, goal, { submit: true })
  await v.type(draft, 'private-change', { replace: true })
  await v.toggle({ label: 'Save a next step' })
  await v.press({ text: 'Use my goal as the title' })
  const title = { label: 'Only this step will be saved in this workspace' }
  assert.equal(v.find(title)?.props.value, goal)
  await v.type(title, 'Signup', { replace: true })
  assert.equal(JSON.stringify(v.persisted), before)
  await v.press({ text: 'Add to Build Board' })
  await v.press({ text: 'Discard draft and start task' })
  assert.equal(v.find(draft), null)
  assert.ok(v.find({ text: 'Draft a plan request' }))
  const board = JSON.stringify(v.persisted)
  assert.ok(board.includes('Signup'))
  assert.equal(board.includes(goal) || board.includes('private-change'), false)
  assert.equal(v.host.calls.length, calls)
  await v.unmount()
})

test('only the separately confirmed next step reaches the board, never the draft', async () => {
  const v = await open()
  const before = JSON.stringify(v.persisted)
  const save = { text: 'Add to Build Board' }
  const step = { label: 'Only this step will be saved in this workspace' }
  const calls = v.host.calls.length
  await v.type(field, 'Improve my private-goal', { submit: true })
  await v.type({ label: 'Message for your chat' }, 'private-edit', { replace: true })
  await v.toggle({ label: 'Save a next step' })
  assert.ok(v.find(save)?.disabled)
  await v.type(step, 'Test signup on a phone')
  assert.equal(JSON.stringify(v.persisted), before)
  await v.press(save)
  assert.ok(v.find({ text: /Added to Build Board/ }))
  assert.equal(v.find(save), null)
  assert.equal(JSON.stringify(v.persisted).includes('private-'), false)
  assert.ok(JSON.stringify(v.persisted).includes('Test signup on a phone'))
  await v.press({ text: 'Discard draft' })
  await v.press({ text: 'Clear' })
  assert.ok(v.find({ text: /Test signup on a phone/ }))
  await v.toggle({ label: 'Walk me through it' })
  assert.equal(v.find({ text: /reopen my draft/ }), null)
  assert.ok(v.find({ text: /exact result/ }))
  assert.equal(v.find({ text: 'Continue where I left off' }), null)
  await v.type(field, 'Continue where I left off', { submit: true })
  await v.toggle({ label: 'Save a next step' })
  await v.type(step, 'test signup on a phone')
  assert.ok(v.find(save)?.disabled)
  assert.equal(v.host.calls.length, calls)
  assert.deepEqual(v.errors, [])
  await v.unmount()
})

test('obvious secrets and local paths never become suggested messages', async () => {
  const v = await open()
  const calls = v.host.calls.length
  for (const value of [
    'Fix token=pretend',
    'Build C:\\Users\\example\\draft',
    'Review /home/example/data',
    'Fix sk-example'
  ]) {
    await v.type(field, value, { replace: true, submit: true })
    assert.ok(v.find({ text: /Remove private details/ }))
    assert.equal(v.find({ label: 'Message for your chat' }), null)
  }
  assert.equal(v.host.calls.length, calls)
  await v.unmount()
})

test('submission finds only user labels and a workspace change clears the question', async () => {
  const v = await open()
  await v.press({ text: 'Show full Guide' })
  await v.toggle({ label: 'Name your chats' })
  await v.type({ label: 'Task for Codex chat 1' }, 'Reset button')
  await v.press({ text: 'Back to simple view' })
  await v.type(field, 'Where is my reset button?', { submit: true })
  assert.ok(v.find({ text: /Codex · Chat 1 · Reset button/ }))
  await v.type(field, 'Keep building', { replace: true, submit: true })
  await v.type({ label: 'Message for your chat' }, 'private-draft', { replace: true })
  const context = { ...workspace, workspaceId: 'folder:other' }
  v.host.respond('workspace.readContext', context)
  await v.emit('workspace.changed', { context })
  assert.equal(v.find(field)?.props.value, '')
  assert.equal(v.find({ text: /Reset button/ }), null)
  assert.equal(JSON.stringify(v.tree()).includes('private-draft'), false)
  await v.unmount()
})
test('no project still offers local directions', async () => {
  const v = await open(false)
  await v.press({ text: 'Find my project chat' })
  assert.ok(v.find({ text: /can’t search or open chats/ }))
  assert.equal(v.host.callsOf('agents.list').length, 0)
  await v.type(field, 'Teach me as we build', { submit: true })
  assert.ok(v.find({ text: /can’t check the current work/ }))
  assert.equal(v.find({ label: 'Walk me through it' }), null)
  await v.press({ text: 'Clear' })
  await v.press({ text: 'Continue where I left off' })
  assert.ok(v.find({ text: /draft is temporary/ }))
  assert.equal(v.find({ label: 'Save a next step' }), null)
  await v.unmount()
})

test('a temporary workspace drafts locally and does not promise a save', async () => {
  const v = await mount(panel, {
    host: mockHost({
      results: {
        'workspace.readContext': {
          displayName: 'Sample',
          branch: '',
          terminals: [{ id: 'private-terminal', title: 'private-title' }]
        },
        'agents.list': { agents: [] }
      }
    })
  })
  await v.toggle({ label: 'Walk me through it' })
  await v.press({ text: 'Try this example' })
  assert.match(
    String(v.find({ label: 'Message for your chat' })?.props.value),
    /I should see my last edit/
  )
  assert.ok(v.find({ text: /draft is temporary/ }))
  assert.equal(v.find({ label: 'Save a next step' }), null)
  assert.equal(v.find({ label: 'Optional: work with a team' }), null)
  assert.equal(JSON.stringify(v.tree()).includes('private-'), false)
  assert.deepEqual(v.persisted.workspace, {})
  await v.unmount()
})

test('a review is a lesson, not verification or a handoff of private notes', async () => {
  const v = await mount(panel, {
    host: mockHost({
      results: {
        'workspace.readContext': workspace,
        'agents.list': { agents: [] }
      }
    }),
    persisted: {
      workspace: {
        checklist: [
          { title: 'Later', stage: 'next' },
          { title: 'Join', stage: 'review', nextCheck: 'private-note' }
        ]
      }
    }
  })
  const before = JSON.stringify(v.persisted)
  const calls = v.host.calls.length
  assert.ok(v.find({ text: /Ready to test: “Join”/ }))
  assert.equal(v.find({ text: 'Help me test it' }), null)
  await v.type(field, 'Review the result', { submit: true })
  const draft = { label: 'Message for your chat' }
  assert.match(String(v.find(draft)?.props.value), /preview/)
  assert.equal(/Join|private-note/.test(String(v.find(draft)?.props.value)), false)
  await v.press({ text: 'Discard draft' })
  await v.press({ text: 'Clear' })
  await v.toggle({ label: 'Walk me through it' })
  await v.toggle({ label: 'Something went wrong' })
  assert.ok(v.find({ text: /Instead I saw/ }))
  await v.toggle({ label: 'I saw what I expected' })
  assert.ok(v.find({ text: /try one mistake/ }))
  await v.toggle({ label: 'Teach me in my chat' })
  assert.ok(v.find({ text: /App Rail/ }))
  assert.equal(JSON.stringify(v.tree()).includes('private-note'), false)
  assert.ok(v.find({ text: /Your saved check/ }))
  assert.equal(JSON.stringify(v.persisted), before)
  assert.equal(v.host.calls.length, calls)
  const agent = {
    agent: 'codex',
    stateStartedAt: 123,
    terminalId: null,
    sessionId: 'private-id',
    title: 'private-title'
  }
  for (const state of ['waiting', 'done'] as const) {
    v.host.respond('agents.list', { agents: [{ ...agent, state }] })
    await v.emit('agent.status.changed', {
      state,
      workspaceId: workspace.workspaceId,
      paneKey: 'sample',
      receivedAt: Date.now()
    })
    await v.type(field, 'Teach me as we build', { replace: true, submit: true })
    assert.ok(v.find({ text: state === 'waiting' ? /Activity Center/ : /Ready to test: “Join”/ }))
    if (state === 'waiting') {
      assert.equal(v.find({ text: /Ready to test/ }), null)
      await v.press({ text: 'Clear' })
      await v.press({ text: 'Help me reply' })
      assert.match(String(v.find(draft)?.props.value), /not approval/)
      await v.press({ text: 'Discard draft' })
    }
    assert.equal(JSON.stringify(v.tree()).includes('private-'), false)
  }
  assert.equal(JSON.stringify(v.persisted), before)
  await v.unmount()
})
