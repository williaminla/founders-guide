import { assert, mockHost, test, mount as simple } from 'orca/testing'
import { mountFull as mount } from './full-guide-fixture'
import * as panel from './panel'

const team = { label: 'Build My Team' }
const optional = { label: 'Optional: work with a team' }
test('practice teaches wrong turns and leaves the mission and host untouched', async () => {
  const view = await simple(panel, { host: host() })
  assert.equal(view.find({ label: 'My mission' }), null)
  await view.toggle(optional)
  await view.toggle({ label: 'My mission' })
  await view.type({ label: 'What should be easier?' }, 'My own goal')
  const before = JSON.stringify(view.persisted)
  const calls = view.host.calls.length
  const press = (text: string) => view.press({ type: 'Button', text })
  for (const text of [
    'Practice the clicks',
    '→ +',
    'New group',
    '→ New bot',
    '→ Start from scratch',
    '→ Create',
    '→ +',
    'New bot',
    '→ New group',
    'Ask for a plan'
  ]) {
    await press(text)
  }
  assert.ok(view.find({ text: /Create your practice group first/ }))
  await press('Create')
  assert.ok(view.find({ text: /Pick all three names first/ }))
  await press('→ Designer')
  await press('Back')
  await press('→ New group')
  await press('✓ Designer')
  for (const text of ['→ Designer', '→ Builder', '→ Reviewer', '→ Create', '→ My team', '→ Send']) {
    await press(text)
  }
  assert.ok(view.find({ text: /pretend reply/ }))
  await press('Practice again')
  assert.ok(view.find({ text: '→ +' }))
  await press('Back to my mission')
  if (!view.find({ label: 'My mission' })) {
    await view.toggle(optional)
  }
  if (!view.find({ label: 'What should be easier?' })) {
    await view.toggle({ label: 'My mission' })
  }
  assert.equal(view.find({ label: 'What should be easier?' })?.props.value, 'My own goal')
  assert.equal(view.host.calls.length, calls)
  assert.equal(JSON.stringify(view.persisted), before)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})
const next = { type: 'Button' as const, text: 'Continue' }
const improvement = { label: 'What should be easier?' }
test('simple view keeps waiting chats and the current step across view switches', async () => {
  const view = await simple(panel, { host: host(true) })
  await view.toggle(optional)
  await view.toggle({ label: 'My mission' })
  const calls = view.host.calls.length
  assert.ok(view.find({ text: 'Codex needs you' }))
  assert.equal(view.find({ text: 'Mission Control' }), null)
  await view.select({ label: 'Try an example' }, 'Make my sign-up button easier to find.')
  await view.press(next)
  await view.press({ text: 'I checked all three in one group' })
  await view.press({ text: 'Show full Guide' })
  await view.press({ text: 'Back to simple view' })
  if (!view.find({ label: 'My mission' })) {
    await view.toggle(optional)
  }
  if (!view.find({ label: 'My decision' })) {
    await view.toggle({ label: 'My mission' })
  }
  assert.ok(view.find({ label: 'My decision' }))
  assert.equal(view.host.calls.length, calls)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})
test('reuse roles, resume review and retry before completing without sending anything', async () => {
  const view = await mount(panel, { host: host() })
  const calls = view.host.calls.length
  await view.toggle(team)
  assert.ok(view.find(next)?.disabled)
  await view.type(improvement, 'Find save')
  await view.press(next)
  await view.toggle({ label: 'Builder' })
  assert.ok(view.find({ type: 'Text', text: /2 remaining/ }))
  assert.ok(view.find(next)?.disabled)
  await view.toggle({ label: 'Product Designer' })
  await view.toggle({ label: 'Quality Reviewer' })
  await view.press(next)
  assert.ok(view.find(next)?.disabled)
  await view.toggle({ label: 'I checked the group and all three members' })
  await view.press(next)
  await view.select({ label: 'My decision' }, 'revise')
  assert.ok(view.find(next)?.disabled)
  assert.equal(view.host.calls.length, calls)
  const persisted = view.persisted
  await view.unmount()
  const again = await mount(panel, { host: host(), persisted })
  const initial = again.host.calls.length
  await again.toggle(team)
  assert.ok(again.find({ type: 'Text', text: /What can we leave out/ }))
  await again.select({ label: 'My decision' }, 'accept')
  await again.press(next)
  await again.press({ text: 'I tested it and it needs work' })
  assert.ok(again.find({ type: 'Text', text: /Retest needed/ }))
  await again.press({ text: 'Try the test again' })
  await again.press({ text: 'I tested it and it helped' })
  assert.ok(again.find({ type: 'Text', text: /Mission complete/ }))
  await again.toggle({ label: 'Restart mission' })
  await again.press({ text: 'Clear mission progress' })
  assert.ok(again.find(next)?.disabled)
  assert.equal(again.host.calls.length, initial)
  assert.deepEqual(again.errors, [])
  await again.unmount()
})
test('a draft stays on step one and private changes never replace it', async () => {
  const view = await mount(panel, { host: host() })
  await view.toggle(team)
  await view.type(improvement, 'Draft')
  const before = JSON.stringify(view.persisted)
  await view.toggle({ label: 'Privacy and saving' })
  await view.press({ text: 'Start private session' })
  await view.type(improvement, 'Private')
  await view.press(next)
  assert.equal(JSON.stringify(view.persisted), before)
  await view.press({ text: 'Discard private session' })
  assert.equal(view.find(improvement)?.props.value, 'Draft')
  await view.unmount()
})
const goal = { label: 'What do you need help with first?' }
const agent = { label: 'Which agent can you use?' }
const setup = { label: 'Optional: create a reusable bot' }
const ready = { type: 'Text' as const, text: /Your prompt is ready. No bot was created/ }
function host(waiting = false) {
  return mockHost({
    results: {
      'workspace.readContext': {
        workspaceId: 'folder:demo',
        displayName: 'Demo',
        branch: '',
        terminals: []
      },
      'agents.list': {
        agents: waiting
          ? [
              {
                agent: 'codex',
                state: 'waiting',
                title: 'private prompt',
                terminalId: null,
                stateStartedAt: 1700000000000
              }
            ]
          : []
      }
    }
  })
}
test('one role at a time: no subscription lookup, auto-send or saved preferences', async () => {
  const view = await mount(panel, { host: host() })
  const calls = view.host.calls.length
  const before = JSON.stringify(view.persisted)
  assert.ok(view.find({ type: 'Text', text: /New here.*Build My Team/ }))
  await view.toggle(team)
  await view.toggle({ label: 'Just help me choose one role' })
  assert.equal(view.find(agent), null)
  await view.select(goal, 'design')
  assert.equal(view.find(ready), null)
  await view.select(agent, 'Codex')
  for (const [id, name] of [
    ['design', 'Product Designer'],
    ['build', 'Builder'],
    ['review', 'Quality Reviewer']
  ]) {
    await view.select(goal, id)
    assert.ok(view.find({ type: 'Text', text: `Start with a ${name}` }))
    assert.ok(view.find(ready))
    await view.toggle(setup)
    assert.ok(view.find({ type: 'Text', text: /Written instructions/ }))
    await view.toggle(setup)
  }
  await view.select(agent, 'Other')
  assert.ok(view.find({ type: 'Text', text: /Open a chat with your available agent/ }))
  await view.press({ text: 'Start team setup over' })
  assert.equal(view.find(ready), null)
  assert.equal(view.host.calls.length, calls)
  assert.equal(JSON.stringify(view.persisted), before)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})
test('waiting chat takes priority; private mode resets setup', async () => {
  const view = await mount(panel, { host: host(true) })
  assert.ok(view.find({ type: 'Heading', text: 'Codex needs you' }))
  assert.equal(view.find({ type: 'Text', text: /New here.*Build My Team/ }), null)
  await view.toggle(team)
  await view.toggle({ label: 'Just help me choose one role' })
  await view.select(goal, 'build')
  await view.select(agent, 'Codex')
  assert.equal(JSON.stringify(view.tree()).includes('private prompt'), false)
  await view.toggle({ label: 'Privacy and saving' })
  await view.press({ text: 'Start private session' })
  assert.equal(view.find(ready), null)
  await view.unmount()
})
