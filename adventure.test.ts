import { assert, mockHost, test } from 'orca/testing'
import { mountFull as mount } from './full-guide-fixture'
import * as panel from './panel'
import { paths } from './quest-deck'
const quests = { label: 'Founder Quests' }
const path = { type: 'Select' as const, label: 'Choose your adventure' }
const step = { text: 'I did this step' }
const finish = { text: 'I finished this quest' }
const privacy = { label: 'Privacy and saving' }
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
test('the map follows verification, live status and dependencies without editing the board', async () => {
  const checklist = [
    { title: 'Join', stage: 'done', featureId: 1 },
    { title: 'Share', stage: 'next', requires: 1, featureId: 2 }
  ]
  const view = await mount(panel, { host: host(), persisted: { workspace: { checklist } } })
  await view.toggle({ label: 'Product Map' })
  await view.toggle({ label: 'Living Product Map' })
  await view.press({ text: /Museum · 1/ })
  assert.ok(view.find({ type: 'Text', text: /Museum · Verified by you/ }))
  assert.deepEqual(view.persisted.workspace.checklist, checklist)
  await view.toggle({ label: 'Edit features' })
  await view.toggle({ label: 'I confirmed Join is live' })
  await view.press({ text: /Town · 1/ })
  assert.ok(view.find({ type: 'Text', text: /Town · Marked live/ }))
  await view.press({ text: 'Reopen' })
  await view.press({ text: /Detour · 1/ })
  assert.ok(view.find({ type: 'Text', text: /Detour · Needs attention/ }))
  assert.ok(view.find({ type: 'Button', text: /Lab · 1/ }))
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('council prompts contain only chosen questions, and clear on perspective changes', async () => {
  const view = await mount(panel, {
    host: host(),
    persisted: { workspace: { checklist: [{ title: 'private feature', stage: 'next' }] } }
  })
  await view.toggle(quests)
  await view.select(path, 'business')
  const before = JSON.stringify(view.persisted)
  const count = view.host.calls.length
  await view.toggle({ label: 'Founder Council' })
  const prompt = { label: 'Council prompt to copy' }
  await view.select({ label: 'First perspective' }, 'engineer')
  await view.press({ text: 'Prepare a council prompt' })
  const draft = String(view.find(prompt)?.props.value)
  assert.ok(draft.includes('Engineer:'))
  assert.ok(draft.includes('Minimalist:'))
  assert.equal(draft.includes('private feature'), false)
  await view.type(prompt, 'private edit')
  await view.select({ label: 'Second perspective' }, 'skeptic')
  assert.equal(view.find(prompt), null)
  assert.equal(JSON.stringify(view.persisted), before)
  assert.equal(view.host.calls.length, count)
  await view.unmount()
})

test('story is opt-in, temporary and invalidated if a selected feature reopens', async () => {
  const checklist = [
    {
      title: 'Cards',
      stage: 'done',
      verifiedDay: '2026-12-15',
      decision: 'private note',
      featureId: 1
    },
    { title: 'Private feature', stage: 'done', featureId: 2 }
  ]
  const view = await mount(panel, { host: host(), persisted: { workspace: { checklist } } })
  await view.toggle(quests)
  await view.select(path, 'learn')
  const before = JSON.stringify(view.persisted)
  const calls = view.host.calls.length
  await view.toggle({ label: 'Your Creation Story' })
  const prepare = { text: 'Prepare my story' }
  const draft = { label: 'Story to review and copy' }
  assert.ok(view.find(prepare)?.disabled)
  await view.type({ label: 'What was hard before?' }, 'Loose notes')
  await view.toggle({ label: '2026-12-15 · I verified: Cards' })
  await view.press(prepare)
  assert.equal(
    view.find(draft)?.props.value,
    'I started with: Loose notes\n2026-12-15 · I verified: Cards'
  )
  await view.type(draft, 'temporary story')
  assert.equal(JSON.stringify(view.persisted), before)
  assert.equal(view.host.calls.length, calls)
  await view.toggle({ label: 'Edit features' })
  await view.select({ label: 'My status for Cards' }, 'review')
  assert.equal(view.find(draft), null)
  await view.press({ text: 'Review changed milestones' })
  assert.ok(view.find(prepare)?.disabled)
  await view.press({ text: 'Clear story' })
  assert.equal(view.find({ label: 'What was hard before?' })?.props.value, '')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('bad progress stays untouched and failed checks take priority over invitations', async () => {
  const adventure = { path: 'business', steps: { business: 100 } }
  const broken = await mount(panel, { host: host(), persisted: { workspace: { adventure } } })
  assert.ok(broken.find({ type: 'Text', text: /Saved quest progress is unreadable/ }))
  assert.deepEqual(broken.persisted.workspace.adventure, adventure)
  await broken.unmount()
  const checklist = [
    { title: 'Join', stage: 'review', checks: { main: 'fail', mistake: 'pending' } }
  ]
  const view = await mount(panel, { host: host(), persisted: { workspace: { checklist } } })
  await view.toggle(quests)
  await view.select(path, 'business')
  await view.toggle({ label: 'Reality Meter' })
  assert.ok(view.find({ type: 'Text', text: /Retest “Join”/ }))
  assert.equal(view.find({ type: 'Text', text: /Find one person to try/ }), null)
  await view.unmount()
})

test('practice decisions can be replayed without changing progress or the project', async () => {
  const view = await mount(panel, { host: host() })
  await view.toggle(quests)
  await view.select(path, 'business')
  const before = JSON.stringify(view.persisted)
  const count = view.host.calls.length
  await view.toggle({ label: 'Founder Simulator' })
  for (const label of ['Add reminders', 'Talk to both groups', 'Invite 100 more']) {
    await view.press({ text: label })
    assert.ok(view.find({ type: 'Text', text: /useful second visit/ }))
    await view.press({ text: 'Try another choice' })
  }
  for (const label of ['Build it now', 'Try to reproduce it', 'Test two sketches']) {
    await view.press({ text: 'Next scenario' })
    await view.press({ text: label })
  }
  await view.press({ text: 'Back to the first scenario' })
  assert.ok(view.find({ text: 'Add reminders' }))
  assert.equal(JSON.stringify(view.persisted), before)
  assert.equal(view.host.calls.length, count)
  await view.unmount()
})

test('observations stay separate from verification and guide the next experiment', async () => {
  const view = await mount(panel, {
    host: host(),
    persisted: { workspace: { checklist: [{ title: 'Page', stage: 'done' }] } }
  })
  await view.toggle(quests)
  await view.select(path, 'business')
  await view.toggle({ label: 'Reality Meter' })
  const tried = { label: 'Has anyone else tried it?' }
  const returned = { label: 'Did anyone come back on their own?' }
  assert.equal(view.find(tried)?.props.value, 'unknown')
  await view.select(returned, 'yes')
  assert.equal(view.find(tried)?.props.value, 'yes')
  await view.select(returned, 'no')
  assert.ok(view.find({ type: 'Text', text: /Pause new features/ }))
  await view.select(tried, 'no')
  assert.equal(view.find(returned)?.props.value, 'unknown')
  await view.select(path, 'life')
  assert.equal(view.find(tried), null)
  await view.select({ label: 'Did it save you time on a repeat run?' }, 'no')
  assert.ok(view.find({ type: 'Text', text: /Count setup/ }))
  await view.toggle({ label: 'Founder Superpowers' })
  await view.press(step)
  await view.press(step)
  await view.press(finish)
  assert.ok(view.find({ type: 'Text', text: /✓ Resourcefulness/ }))
  await view.press({ text: 'Undo last step' })
  assert.equal(view.find({ type: 'Text', text: /✓ Resourcefulness/ }), null)
  assert.deepEqual(view.persisted.workspace.adventure, {
    path: 'life',
    steps: { life: 2 },
    evidence: { tried: 'no', saved: 'no' }
  })
  await view.unmount()
})

test('all paths complete independently, undo and resume without host calls or board changes', async () => {
  const view = await mount(panel, { host: host() })
  const count = view.host.calls.length
  await view.toggle(quests)
  for (const route of paths) {
    await view.select(path, route.value)
    for (const quest of route.quests) {
      assert.ok(view.find({ type: 'Text', text: quest.name }))
      await view.press(step)
      await view.press(step)
      await view.press(finish)
    }
    assert.equal(view.find(step), null)
  }
  await view.select(path, 'life')
  await view.press({ text: 'Undo last step' })
  assert.ok(view.find(finish))
  assert.equal(view.host.calls.length, count)
  assert.equal(view.persisted.workspace.checklist, undefined)
  const persisted = view.persisted
  await view.unmount()
  const again = await mount(panel, { host: host(), persisted })
  await again.toggle(quests)
  assert.equal(again.find(path)?.props.value, 'life')
  assert.ok(again.find(finish))
  await again.toggle(privacy)
  await again.press({ text: 'Start private session' })
  assert.equal(again.find(finish), null)
  await again.select(path, 'business')
  await again.press(step)
  await again.press({ text: 'Discard private session' })
  assert.ok(again.find(finish))
  await again.press({ text: 'Clear workspace data' })
  await again.press({ text: 'Erase Guide data' })
  assert.equal(again.persisted.workspace.adventure, null)
  assert.deepEqual(again.errors, [])
  await again.unmount()
})
