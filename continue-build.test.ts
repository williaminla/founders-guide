import { assert, mockHost, mount, test, type TestPanel } from 'orca/testing'
import type { SavedTask } from './feature-records'
import * as panel from './panel'

const workspace = { workspaceId: 'folder:demo', displayName: 'Demo', branch: '', terminals: [] }
const task = {
  title: 'Save a card',
  stage: 'next',
  decision: 'private-decision',
  section: 'private-section'
}
const feature = { label: 'Feature to work on' }
const check = { label: 'How will I test this?' }
const draft = { label: 'Message for your chat' }
const back = { text: 'Discard draft and return to task' }

function open(checklist: SavedTask[], waiting = false) {
  const agent = {
    agent: 'codex',
    state: 'waiting' as const,
    stateStartedAt: 123,
    terminalId: null,
    sessionId: 'private-session',
    title: 'private-chat'
  }
  return mount(panel, {
    host: mockHost({
      results: {
        'workspace.readContext': workspace,
        'agents.list': { agents: waiting ? [agent] : [] }
      }
    }),
    persisted: { workspace: { checklist } }
  })
}

async function checkDraft(view: TestPanel, text: string, request: RegExp) {
  const before = JSON.stringify(view.persisted)
  const selected = view.find(feature)?.props.value
  assert.equal(view.find(draft), null)
  await view.press({ text })
  const message = String(view.find(draft)?.props.value)
  assert.match(message, /^My goal: Save a card\n\n/)
  assert.match(message, request)
  assert.equal(message.includes('private-'), false)
  await view.type(draft, 'temporary edit', { replace: true })
  await view.press(back)
  assert.equal(view.find(draft), null)
  assert.equal(view.find(feature)?.props.value, selected)
  assert.equal(JSON.stringify(view.persisted), before)
}

test('simple view keeps the chosen feature and its check from planning through verification', async () => {
  const view = await open([{ title: 'private-other', stage: 'next' }, task])
  const calls = view.host.calls.length
  const begin = { text: 'I reviewed the plan · mark Building' }
  const verify = { text: 'I tested it and it works' }
  assert.equal(view.find(draft), null)
  await view.press({ text: 'Continue building' })
  const options = view.find(feature)?.props.options as { value: string }[]
  await view.select(feature, options[1].value)
  assert.ok(view.find(begin)?.disabled)
  await view.type(check, 'private-test')
  await checkDraft(view, 'Draft a plan request', /smallest useful version/)
  assert.equal(view.find(check)?.props.value, 'private-test')
  await view.press(begin)
  await checkDraft(view, 'Draft a build request', /After I approve, build only/)
  await view.press({ text: 'I have a preview to test' })
  await view.select({ label: 'Your main check' }, 'pass')
  await checkDraft(view, 'Draft a test request', /one mistake/)
  assert.equal(view.find({ label: 'Your main check' })?.props.value, 'pass')
  assert.ok(view.find(verify)?.disabled)
  await view.select({ label: 'One common mistake' }, 'fail')
  assert.ok(view.find(verify)?.disabled)
  await view.select({ label: 'One common mistake' }, 'pass')
  await view.press(verify)
  assert.ok(view.find({ text: 'You verified “Save a card”.' }))
  const rows = view.persisted.workspace.checklist as SavedTask[]
  assert.deepEqual(
    rows.map((row) => row.stage),
    ['next', 'done']
  )
  assert.equal(rows[1].nextCheck, 'private-test')
  assert.equal(rows[1].live, undefined)
  await view.press({ text: 'Back to Ask' })
  assert.ok(view.find({ text: 'Continue building' }))
  assert.equal(view.host.calls.length, calls)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('a decision stays private and unresolved until the user resumes the task', async () => {
  const view = await open([{ ...task, stage: 'stuck', nextCheck: 'private-check' }])
  const calls = view.host.calls.length
  await view.press({ text: 'Work through this decision' })
  assert.ok(view.find({ text: 'private-decision' }))
  await checkDraft(view, 'Draft a question', /Compare two options/)
  await view.press({ text: 'I resolved it · resume building' })
  assert.equal(view.find(check)?.props.value, 'private-check')
  assert.ok(view.find({ text: 'Draft a build request' }))
  assert.equal(view.host.calls.length, calls)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('a waiting chat takes priority over a saved review without sharing the feature', async () => {
  const view = await open([{ ...task, stage: 'review', nextCheck: 'private-check' }], true)
  const calls = view.host.calls.length
  const before = JSON.stringify(view.persisted)
  assert.equal(view.find({ text: 'Test this step' }), null)
  assert.equal(view.find(draft), null)
  await view.press({ text: 'Help me reply' })
  const message = String(view.find(draft)?.props.value)
  assert.match(message, /not approval/)
  assert.equal(/Save a card|private-/.test(message), false)
  assert.equal(JSON.stringify(view.persisted), before)
  assert.equal(view.host.calls.length, calls)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('switching workspaces clears the selected task and temporary draft', async () => {
  const view = await open([{ ...task, stage: 'review', nextCheck: 'private-check' }])
  const calls = view.host.calls.length
  const before = JSON.stringify(view.persisted)
  await view.press({ text: 'Test this step' })
  await view.press({ text: 'Draft a test request' })
  await view.type(draft, 'temporary edit', { replace: true })
  assert.equal(view.host.calls.length, calls)
  const context = { ...workspace, workspaceId: 'folder:elsewhere' }
  view.host.respond('workspace.readContext', context)
  await view.emit('workspace.changed', { context })
  assert.equal(view.find(draft), null)
  assert.equal(view.find(feature), null)
  assert.equal(view.find({ label: 'What would you like to build next?' })?.props.value, '')
  const privateData = /temporary edit|Save a card|private-/
  assert.equal(privateData.test(JSON.stringify(view.tree())), false)
  assert.equal(privateData.test(JSON.stringify(view.host.calls)), false)
  assert.equal(JSON.stringify(view.persisted), before)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})
