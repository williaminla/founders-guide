import { assert, hostError, mockHost, test } from 'orca/testing'
import { mountFull as mount } from './full-guide-fixture'
import * as panel from './panel'

const workspace = { workspaceId: 'folder:demo', displayName: 'Demo', branch: '', terminals: [] }
const help = { label: 'I’m stuck' }
const issue = { label: 'What’s happening?' }
const word = { label: 'Explain a word' }
const reports = (state: string) => ({
  agents: [
    {
      agent: 'codex',
      state,
      terminalId: null,
      title: 'private-title',
      stateStartedAt: 1700000000000
    }
  ]
})

test('help remains local without a selected workspace or status access', async () => {
  for (const context of [null, workspace]) {
    const host = mockHost({
      results: {
        'workspace.readContext': context,
        'agents.list': () => {
          throw hostError('unavailable')
        }
      }
    })
    const view = await mount(panel, { host })
    const count = host.calls.length
    await view.toggle(help)
    assert.equal(view.find(issue)?.props.value, 'workspace')
    await view.select(issue, 'lost')
    await view.toggle({ label: 'Still stuck?' })
    assert.ok(view.find({ type: 'Text', text: /not an app backup/ }))
    await view.select(word, 'rollback')
    assert.ok(view.find({ type: 'Text', text: /won’t necessarily undo/ }))
    assert.equal(host.calls.length, count)
    assert.deepEqual(view.persisted, { plugin: {}, workspace: {}, storage: {} })
    assert.deepEqual(view.errors, [])
    await view.unmount()
  }
})

test('manual help survives status updates but resets with the workspace', async () => {
  const host = mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': reports('waiting') }
  })
  const view = await mount(panel, { host })
  await view.toggle(help)
  assert.equal(view.find(issue)?.props.value, 'request')
  assert.equal(view.find(word)?.props.value, 'permission')
  const count = host.calls.length
  for (const [field, expected] of [
    [issue, 9],
    [word, 12]
  ] as const) {
    const options = (view.find(field)?.props.options ?? []) as { value: string }[]
    assert.equal(options.length, expected)
    for (const option of options) {
      await view.select(field, option.value)
      assert.equal(view.find(field)?.props.value, option.value)
    }
  }
  await view.select(issue, 'error')
  await view.select(word, 'deployment')
  assert.equal(host.calls.length, count)
  host.respond('agents.list', reports('done'))
  await view.emit('agent.status.changed', {
    state: 'done',
    workspaceId: workspace.workspaceId,
    paneKey: 'example',
    receivedAt: Date.now(),
    title: 'private-title'
  })
  assert.equal(view.find(issue)?.props.value, 'error')
  assert.equal(view.find(word)?.props.value, 'deployment')
  await view.press({ text: 'Use suggested help' })
  assert.equal(view.find(word)?.props.value, 'verified')
  await view.select(issue, 'lost')
  const other = { ...workspace, workspaceId: 'folder:other' }
  host.respond('workspace.readContext', other)
  await view.emit('workspace.changed', { context: other })
  if (!view.find(issue)) {
    await view.toggle(help)
  }
  assert.equal(view.find(issue)?.props.value, 'words')
  assert.equal(JSON.stringify(view.tree()).includes('private-title'), false)
  assert.deepEqual(view.persisted, { plugin: {}, workspace: {}, storage: {} })
  await view.unmount()
})
