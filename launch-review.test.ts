import { assert, mockHost, test } from 'orca/testing'
import { mountFull as mount } from './full-guide-fixture'
import * as panel from './panel'

const launch = { label: 'Ready to Launch?' }
const boxes = [
  'I finished the main task',
  'Only the right people can see the result',
  'Testing won’t charge or contact real people',
  'My tester knows how to reach me',
  'I know how to stop the trial'
].map((label) => ({ label }))
const ready = { type: 'Text' as const, text: /Invite one trusted tester/ }
const feature = { title: 'Signup', stage: 'done', featureId: 3 }
function host() {
  return mockHost({
    results: {
      'workspace.readContext': {
        workspaceId: 'folder:demo',
        displayName: 'Demo',
        branch: '',
        terminals: []
      },
      'agents.list': { agents: [] }
    }
  })
}

const trialChoice = { label: 'What should they try?' }
const invitation = { label: 'Invitation to copy' }
const outcome = { label: 'How did it go?' }
const pause = { label: 'Where did they pause?' }
const add = { text: 'Add to Build Board' }
const complete = { features: [3], confirmed: ['journey', 'privacy', 'effects', 'help', 'recovery'] }
test('trial feedback becomes one linked task only on request, with a retest and no private notes', async () => {
  const original = {
    ...feature,
    section: 'Accounts',
    decision: 'personal note',
    nextCheck: 'personal check'
  }
  const checklist = [original]
  const view = await mount(panel, {
    host: host(),
    persisted: { workspace: { checklist, launchReview: complete } }
  })
  const calls = view.host.calls.length
  await view.toggle(launch)
  await view.select(trialChoice, '3')
  for (const result of ['waiting', 'risk', 'alone', 'help']) {
    await view.select(outcome, result)
    assert.equal(view.find(add), null)
  }
  await view.select(pause, 'start')
  assert.ok(view.find({ type: 'Text', text: /Improve next:/ }))
  await view.select(outcome, 'stuck')
  await view.select(pause, 'end')
  assert.ok(view.find({ type: 'Text', text: /Fix first:/ }))
  assert.deepEqual(view.persisted.workspace.checklist, checklist)
  await view.press(add)
  assert.equal(view.find(add), null)
  const nextCheck = 'A new tester can tell what changed without asking if it worked.'
  assert.deepEqual(view.persisted.workspace.checklist, [
    original,
    {
      title: 'Make success visible: Signup',
      featureId: 4,
      requires: 3,
      section: 'Accounts',
      stage: 'next',
      nextCheck,
      decision: 'Fix first: tester couldn’t finish. Knowing it worked.'
    }
  ])
  assert.equal(view.persisted.workspace.launchReview, null)
  await view.toggle({ label: 'Build with me' })
  assert.equal(view.find({ label: 'How will I test this?' })?.props.value, nextCheck)
  assert.equal(view.host.calls.length, calls)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})
test('duplicate suggestions and full boards preserve the original trial', async () => {
  const launchReview = { ...complete, trial: { feature: 3, outcome: 'help', pause: 'middle' } }
  for (const full of [true, false]) {
    const ideas = Array.from({ length: full ? 9 : 1 }, (_, i) => ({
      title: full ? `Later ${i}` : 'simplify the difficult step: signup',
      stage: 'idea',
      featureId: 4 + i
    }))
    const workspace = { checklist: [feature, ...ideas], launchReview }
    const view = await mount(panel, { host: host(), persisted: { workspace } })
    await view.toggle(launch)
    assert.equal(view.find(add), null)
    assert.ok(view.find({ type: 'Text', text: full ? /board is full/ : /already on your board/ }))
    assert.deepEqual(view.persisted.workspace, workspace)
    await view.unmount()
  }
})
test('first trial keeps only structured answers and never contacts a tester', async () => {
  const checklist = [{ ...feature, decision: 'private decision', nextCheck: 'private note' }]
  const view = await mount(panel, { host: host(), persisted: { workspace: { checklist } } })
  const count = view.host.calls.length
  await view.toggle(launch)
  for (const box of boxes) {
    assert.equal(view.find(trialChoice), null)
    await view.toggle(box)
  }
  await view.select(trialChoice, '3')
  const message = String(view.find(invitation)?.props.value)
  assert.ok(message.includes('Signup'))
  assert.equal(/private decision|private note/.test(message), false)
  await view.type(invitation, 'temporary example', { replace: true })
  assert.equal(JSON.stringify(view.persisted).includes('temporary example'), false)
  await view.select(outcome, 'stuck')
  assert.equal(view.find(invitation), null)
  await view.select(pause, 'end')
  assert.ok(view.find({ type: 'Text', text: /Show the result immediately/ }))
  assert.equal(view.find(ready), null)
  assert.equal(view.host.calls.length, count)
  assert.deepEqual(view.persisted.workspace.checklist, checklist)
  const persisted = view.persisted
  await view.unmount()
  const again = await mount(panel, { host: host(), persisted })
  await again.toggle(launch)
  assert.equal(again.find(pause)?.props.value, 'end')
  await again.select(outcome, 'risk')
  assert.ok(again.find({ type: 'Text', text: /Stop the trial/ }))
  assert.equal(again.find(invitation), null)
  await again.select(outcome, 'alone')
  assert.ok(again.find({ type: 'Text', text: /finished on their own/ }))
  await again.press({ text: 'Clear trial result' })
  assert.ok(again.find(ready))
  await again.select(trialChoice, '3')
  await again.press({ text: 'Start checks over' })
  assert.equal(again.find(invitation), null)
  assert.equal(again.persisted.workspace.launchReview, null)
  assert.deepEqual(again.errors, [])
  await again.unmount()
})

test('launch review remembers checks, never publishes, and resets when a feature reopens', async () => {
  const checklist = [feature, { title: 'Later', stage: 'idea', featureId: 4 }]
  const view = await mount(panel, { host: host(), persisted: { workspace: { checklist } } })
  const count = view.host.calls.length
  await view.toggle(launch)
  for (const box of boxes) {
    assert.equal(view.find(ready), null)
    await view.toggle(box)
  }
  assert.ok(view.find(ready))
  assert.equal(view.host.calls.length, count)
  assert.deepEqual(view.persisted.workspace.checklist, checklist)
  assert.deepEqual(view.persisted.workspace.launchReview, {
    features: [3],
    confirmed: ['journey', 'privacy', 'effects', 'help', 'recovery']
  })
  const persisted = view.persisted
  await view.unmount()
  const again = await mount(panel, { host: host(), persisted })
  await again.toggle(launch)
  assert.ok(again.find(ready))
  await again.toggle(boxes[1])
  assert.equal(again.find(ready), null)
  await again.toggle({ label: 'Edit features' })
  await again.press({ text: 'Reopen' })
  assert.equal(again.persisted.workspace.launchReview, null)
  assert.ok(again.find({ type: 'Text', text: /Try “Signup” in Build with me/ }))
  assert.deepEqual(again.errors, [])
  await again.unmount()
})

test('an empty board, missing prerequisite, decision or failed idea blocks a trial', async () => {
  const cases = [
    [[], /Choose one thing/],
    [[{ ...feature, requires: 7 }], /missing or circular/],
    [[{ ...feature, stage: 'stuck' }], /Resolve the decision/],
    [
      [feature, { title: 'Invite', stage: 'idea', checks: { main: 'fail', mistake: 'pending' } }],
      /Retest “Invite”/
    ]
  ] as const
  for (const [checklist, text] of cases) {
    const view = await mount(panel, {
      host: host(),
      persisted: { workspace: { checklist: [...checklist] } }
    })
    await view.toggle(launch)
    assert.ok(view.find({ type: 'Text', text }))
    assert.equal(view.find(boxes[0]), null)
    await view.unmount()
  }
})

test('private checkmarks never overwrite saved answers and workspace erasure clears them', async () => {
  const launchReview = { features: [3], confirmed: ['help'] }
  const view = await mount(panel, {
    host: host(),
    persisted: { workspace: { checklist: [feature], launchReview } }
  })
  await view.toggle({ label: 'Privacy and saving' })
  await view.press({ text: 'Start private session' })
  await view.toggle({ label: 'Edit features' })
  await view.type({ label: 'New feature' }, 'Demo')
  await view.press({ text: 'Add feature' })
  await view.select({ label: 'My status for Demo' }, 'done')
  await view.toggle(launch)
  await view.toggle(boxes[0])
  assert.deepEqual(view.persisted.workspace.launchReview, launchReview)
  await view.press({ text: 'Discard private session' })
  assert.equal(view.find(boxes[0])?.props.checked, false)
  assert.equal(view.find(boxes[3])?.props.checked, true)
  await view.press({ text: 'Clear workspace data' })
  await view.press({ text: 'Erase Guide data' })
  assert.equal(view.persisted.workspace.launchReview, null)
  await view.unmount()
})
