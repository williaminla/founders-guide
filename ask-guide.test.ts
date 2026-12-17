import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'

const field = { label: 'What are you trying to do?' }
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
test('Ask routes only on request, clarifies and never saves or sends', async () => {
  const v = await open()
  const calls = v.host.calls.length
  const before = JSON.stringify(v.persisted)
  assert.ok(v.find({ text: 'Ask Founder’s Guide' }))
  assert.ok(v.find({ text: 'Ask' })?.disabled)
  for (const [question, expected] of [
    ['Where is the chat to work on Founder’s Guide?', /Bots → Founder’s Guide Team/],
    ['Which chat should I go into to ask how to implement this?', /Bots → Guide Builder/],
    ['Should we add a button?', /Bots → Founder’s Guide Team/],
    ['Can we change the sign-up button?', /deciding what to do/],
    ['Review the result', /Bots → Guide Reviewer/],
    ['Improve the layout', /Bots → Guide Designer/],
    ['Where am I?', /My project.*left sidebar/],
    ['Something else', /Which kind of help/]
  ] as const) {
    await v.type(field, question, { replace: true })
    assert.equal(v.find({ text: /Left sidebar → Bots/ }), null)
    await v.press({ text: 'Ask' })
    assert.ok(v.find({ text: expected }), question)
  }
  await v.press({ text: 'Build or fix something' })
  assert.ok(v.find({ text: /Bots → Guide Builder/ }))
  await v.press({ text: 'Clear' })
  assert.equal(v.find(field)?.props.value, '')
  assert.equal(JSON.stringify(v.persisted), before)
  assert.equal(v.host.calls.length, calls)
  assert.equal(JSON.stringify(v.tree()).includes('private-'), false)
  assert.deepEqual(v.errors, [])
  await v.unmount()
})
test('Enter finds only user labels and a workspace change clears the question', async () => {
  const v = await open()
  await v.press({ text: 'Show full Guide' })
  await v.toggle({ label: 'Name your chats' })
  await v.type({ label: 'Task for Codex chat 1' }, 'Reset button')
  await v.press({ text: 'Back to simple view' })
  await v.type(field, 'Where is my reset button?', { submit: true })
  assert.ok(v.find({ text: /Codex · Chat 1 · Reset button/ }))
  const context = { ...workspace, workspaceId: 'folder:other' }
  v.host.respond('workspace.readContext', context)
  await v.emit('workspace.changed', { context })
  assert.equal(v.find(field)?.props.value, '')
  assert.equal(v.find({ text: /Reset button/ }), null)
  await v.unmount()
})
test('no project still offers local directions', async () => {
  const v = await open(false)
  await v.press({ text: 'Find my project chat' })
  assert.ok(v.find({ text: /not a verified match/ }))
  assert.equal(v.host.callsOf('agents.list').length, 0)
  await v.unmount()
})
