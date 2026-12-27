import { assert, mockHost, test, type TestPanel } from 'orca/testing'
import { mountFull as mount } from './full-guide-fixture'
import * as panel from './panel'
const workspace = { workspaceId: 'folder:test', displayName: 'Demo', branch: '', terminals: [] }
const plan = { label: 'Plan a first version' }
const addPlan = { type: 'Button' as const, text: 'Add plan to board' }
const guide = { label: 'Build with me' }
const begin = { text: 'I reviewed the plan · mark Building' }
const tryPreview = { text: 'I have a preview to test' }
const verify = { text: 'I tested it and it works' }
const main = { label: 'Your main check' }
const mistake = { label: 'One common mistake' }

test('plan to preview to retry to verification keeps the next feature locked until verified', async () => {
  const view = await mount(panel, { host: planHost() })
  const calls = view.host.calls.length
  await view.toggle(plan)
  await view.press({ text: 'Study tool' })
  await view.press(addPlan)
  await view.toggle(guide)
  const feature = { label: 'Feature to work on' }
  const options = view.find(feature)?.props.options as { value: string }[]
  assert.equal(
    view.find({ label: 'How will I test this?' })?.props.value,
    'Reopen the card and check both sides.'
  )
  await view.select(feature, options[1].value)
  assert.equal(view.find(begin), null)
  await view.toggle({ label: 'Explain “Prerequisite”' })
  assert.ok(view.find({ type: 'Text', text: /Something you need to check first/ }))
  await view.press({ text: 'Work on Create a flashcard' })
  await view.press(begin)
  await view.press(tryPreview)
  await view.toggle({ label: 'Explain “Preview”' })
  assert.ok(view.find({ type: 'Text', text: /can still use real services/ }))
  await view.select(main, 'fail')
  await view.toggle({ label: 'It didn’t work' })
  await view.press({ text: 'Return to Building' })
  assert.ok(view.find({ type: 'Text', text: 'Building · 1' }))
  await view.press(tryPreview)
  assert.equal(view.find(main)?.props.value, 'fail')
  await view.select(main, 'pass')
  await view.select(mistake, 'skip')
  await view.press(verify)
  await view.toggle({ label: 'Explain “Live”' })
  assert.ok(view.find({ type: 'Text', text: /address your users actually visit/ }))
  assert.ok(view.find({ type: 'Text', text: /You verified “Create a flashcard”/ }))
  assert.equal(JSON.stringify(view.persisted).includes('"live":true'), false)
  await view.press({ text: 'Continue with Quiz yourself with saved cards' })
  assert.ok(view.find(begin)?.disabled)
  assert.equal(view.host.calls.length, calls)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('a legacy feature requires a personal check and resumes its decision after reopening', async () => {
  const view = await mount(panel, {
    host: planHost(),
    persisted: { workspace: { checklist: [{ title: 'My page', stage: 'next' }] } }
  })
  await view.toggle(guide)
  assert.ok(view.find(begin)?.disabled)
  await view.type({ label: 'How will I test this?' }, 'Open it on a phone')
  await view.press(begin)
  await view.press({ text: 'I need a decision' })
  const persisted = view.persisted
  await view.unmount()
  const again = await mount(panel, { host: planHost(), persisted })
  await again.toggle(guide)
  await again.press({ text: 'I resolved it · resume building' })
  assert.equal(again.find({ label: 'How will I test this?' })?.props.value, 'Open it on a phone')
  await again.press(tryPreview)
  assert.ok(again.find(verify))
  await again.unmount()
})
test('failed checks survive reopening without the report or any extra host calls', async () => {
  const view = await mount(panel, {
    host: planHost(),
    persisted: {
      workspace: { checklist: [{ title: 'Signup', stage: 'review', nextCheck: 'private-note' }] }
    }
  })
  const calls = view.host.calls.length
  await view.toggle(guide)
  assert.ok(view.find(verify)?.disabled)
  await view.select(main, 'pass')
  await view.select(mistake, 'fail')
  await view.toggle({ label: 'It didn’t work' })
  const prepare = { type: 'Button' as const, text: 'Prepare bug report' }
  const actual = { label: 'What happened instead?' }
  const draft = { label: 'Bug report for your chat' }
  await view.type({ label: 'What did you do?' }, 'Submitted empty form')
  await view.type({ label: 'What did you expect?' }, 'Show a warning')
  assert.ok(view.find(prepare)?.disabled)
  await view.type(actual, 'Blank screen')
  await view.press(prepare)
  const message = String(view.find(draft)?.props.value)
  assert.ok(message.includes('Actual: Blank screen'))
  assert.equal(message.includes('private-note'), false)
  await view.type(actual, ' again')
  assert.equal(view.find(draft), null)
  await view.press(prepare)
  const persisted = view.persisted
  assert.equal(
    /Submitted empty form|Show a warning|Blank screen/.test(JSON.stringify(persisted)),
    false
  )
  assert.equal(view.host.calls.length, calls)
  await view.unmount()
  const again = await mount(panel, { host: planHost(), persisted })
  await again.toggle(guide)
  await again.toggle({ label: 'Edit features' })
  assert.ok(again.find({ text: 'I verified it' })?.disabled)
  assert.equal(again.find(mistake)?.props.value, 'fail')
  await again.toggle({ label: 'It didn’t work' })
  assert.equal(again.find(actual)?.props.value, '')
  await again.select(mistake, 'pass')
  assert.equal(again.find(verify)?.disabled, false)
  await again.type({ label: 'How will I test this?' }, ' revised')
  assert.equal(again.find(main)?.props.value, 'pending')
  assert.ok(again.find(verify)?.disabled)
  assert.deepEqual(again.errors, [])
  await again.unmount()
})

test('unfinished notes can be completed later and obvious private details block drag', async () => {
  const view = await mount(panel, {
    host: planHost(),
    persisted: {
      workspace: { checklist: [{ title: 'Signup', stage: 'review', nextCheck: 'private-check' }] }
    }
  })
  const calls = view.host.calls.length
  const actual = { label: 'What happened instead?' }
  const prepare = { type: 'Button' as const, text: 'Prepare bug report' }
  const drag = { text: 'Get ready to drag' }
  const draft = { label: 'Bug report for your chat' }
  await view.toggle(guide)
  await view.select(main, 'fail')
  await view.toggle({ label: 'It didn’t work' })
  await view.type(actual, 'Blank page')
  await view.press({ text: 'Return to Building' })
  await view.press({ text: 'Keep my report' })
  await view.toggle({ label: 'My earlier report' })
  assert.equal(view.find(actual)?.props.value, 'Blank page')
  assert.ok(view.find(prepare)?.disabled)
  await view.type({ label: 'What did you do?' }, 'Clicked signup')
  await view.type({ label: 'What did you expect?' }, 'See a form')
  await view.type(actual, 'token=example', { replace: true })
  assert.ok(view.find(prepare)?.disabled)
  await view.type(actual, 'Blank page', { replace: true })
  await view.press(prepare)
  assert.match(String(view.find(draft)?.props.value), /Blank page/)
  await view.type(draft, 'Check /home/example', { replace: true })
  assert.ok(view.find(drag)?.disabled)
  await view.type(draft, 'Please review signup.', { replace: true })
  await view.press(drag)
  assert.equal(view.find(draft)?.props.value, 'Please review signup.')
  await view.press({ text: 'Clear report' })
  assert.equal(view.find({ label: 'My earlier report' }), null)
  assert.equal(view.host.calls.length, calls)
  assert.equal(/Blank page|token=|Please review/.test(JSON.stringify(view.persisted)), false)
  await view.unmount()
})

function planHost() {
  return mockHost({
    results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
  })
}
test('a draft resumes without adding features, then links only the planned steps locally', async () => {
  const view = await mount(panel, {
    host: planHost(),
    persisted: { workspace: { checklist: [{ title: 'Home', stage: 'done', featureId: 9 }] } }
  })
  await view.toggle(plan)
  await view.press({ text: 'Study tool' })
  await view.type({ label: 'What can someone do first?' }, 'Write a question', { replace: true })
  const persisted = view.persisted
  assert.deepEqual(persisted.workspace.checklist, [{ title: 'Home', stage: 'done', featureId: 9 }])
  await view.unmount()
  const again = await mount(panel, { host: planHost(), persisted })
  const count = again.host.calls.length
  await again.toggle(plan)
  assert.ok(again.find({ type: 'Text', text: 'Build first: Write a question' }))
  await again.press(addPlan)
  assert.ok(again.find({ type: 'Text', text: /Plan added/ }))
  assert.equal(again.find(addPlan), null)
  assert.equal(again.persisted.workspace.firstVersion, null)
  assert.deepEqual(again.persisted.workspace.checklist, [
    { title: 'Home', stage: 'done', featureId: 9 },
    {
      title: 'Write a question',
      section: 'Study tool',
      featureId: 10,
      stage: 'next',
      nextCheck: 'Reopen the card and check both sides.'
    },
    {
      title: 'Quiz yourself with saved cards',
      section: 'Study tool',
      featureId: 11,
      requires: 10,
      stage: 'next'
    },
    { title: 'Share decks with friends', section: 'Study tool', featureId: 12, stage: 'idea' }
  ])
  assert.equal(again.host.calls.length, count)
  await again.unmount()
})
test('duplicate names and insufficient space keep the existing board untouched', async () => {
  const checklist = Array.from({ length: 9 }, (_, i) => ({
    title: i ? `Feature ${i}` : 'ADD A TASK',
    stage: 'next'
  }))
  const view = await mount(panel, { host: planHost(), persisted: { workspace: { checklist } } })
  await view.toggle(plan)
  await view.press({ text: 'Daily planner' })
  assert.ok(view.find({ type: 'Text', text: /appears twice/ }))
  assert.ok(view.find({ type: 'Text', text: /has 1 left/ }))
  assert.ok(view.find(addPlan)?.disabled)
  assert.deepEqual(view.persisted.workspace.checklist, checklist)
  await view.unmount()
})
test('private planning and adding features leave no workspace draft or checklist', async () => {
  const view = await mount(panel, { host: planHost() })
  await view.toggle({ label: 'Privacy and saving' })
  await view.press({ text: 'Start private session' })
  await view.toggle(plan)
  await view.press({ text: 'Portfolio' })
  await view.press(addPlan)
  await view.toggle(guide)
  await view.press(begin)
  await view.press(tryPreview)
  await view.select(main, 'pass')
  await view.select(mistake, 'pass')
  await view.press(verify)
  assert.deepEqual(view.persisted.workspace, {})
  await view.press({ text: 'Discard private session' })
  assert.equal(JSON.stringify(view.tree()).includes('Show one project'), false)
  await view.unmount()
})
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
