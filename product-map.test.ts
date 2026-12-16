import { assert, mockHost, mount, test, type TestPanel } from 'orca/testing'
import * as panel from './panel'
const workspace = { workspaceId: 'folder:test', displayName: 'Demo', branch: '', terminals: [] }
function heading(view: TestPanel, text: string) {
  assert.ok(view.find({ type: 'Heading', text }))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
}
test('legacy features share a board and map, including stable links after reopening', async () => {
  const results = { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  const view = await mount(panel, {
    host: mockHost({ results }),
    persisted: {
      workspace: {
        checklist: [
          { title: 'Profile', stage: 'review' },
          { title: 'Signup', stage: 'next' }
        ]
      }
    }
  })
  heading(view, 'Build Board')
  const count = view.host.calls.length
  await view.toggle({ label: 'Product Map' })
  await view.toggle({ label: 'Map: Profile' })
  await view.type({ label: 'Product area for Profile' }, 'Accounts')
  await view.select({ label: 'Verify before Profile' }, '2')
  assert.ok(view.find({ type: 'Text', text: 'Waiting for: Signup' }))
  assert.ok(view.find({ type: 'Text', text: /Start “Signup”/ }))
  assert.equal(view.host.calls.length, count)
  const persisted = view.persisted
  await view.unmount()
  const again = await mount(panel, { host: mockHost({ results }), persisted })
  await again.toggle({ label: 'Product Map' })
  heading(again, 'Accounts')
  await again.toggle({ label: 'Edit features' })
  assert.ok(again.find({ type: 'Button', text: 'I verified it' })?.disabled)
  await again.select({ label: 'My status for Signup' }, 'done')
  assert.ok(again.find({ type: 'Text', text: 'Prerequisite verified: Signup' }))
  assert.equal(again.find({ type: 'Button', text: 'I verified it' })?.disabled, false)
  await again.unmount()
})

test('only a separate founder confirmation marks a verified feature live', async () => {
  const view = await mount(panel, {
    host: mockHost({
      results: {
        'workspace.readContext': workspace,
        'agents.list': {
          agents: [
            {
              agent: 'codex',
              state: 'done',
              terminalId: null,
              title: null,
              stateStartedAt: 1700000000000
            }
          ]
        }
      }
    })
  })
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Signup')
  await view.press({ text: 'Add feature' })
  const live = { label: 'I confirmed Signup is live' }
  assert.equal(view.find(live), null)
  await view.select({ label: 'My status for Signup' }, 'done')
  assert.equal(view.find({ type: 'Text', text: /Signup · Live/ }), null)
  await view.toggle(live)
  assert.ok(view.find({ type: 'Text', text: 'Signup · Live' }))
  assert.ok(JSON.stringify(view.persisted.workspace.checklist).includes('"live":true'))
  await view.press({ text: 'Reopen' })
  assert.equal(JSON.stringify(view.persisted.workspace.checklist).includes('"live"'), false)
  await view.unmount()
})
