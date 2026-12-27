import { assert, mockHost, mount, test, type TestPanel } from 'orca/testing'
import type { SavedTask } from './feature-records'
import * as panel from './panel'

const workspace = { workspaceId: 'folder:cards', displayName: 'Cards', branch: '', terminals: [] }
const start = { text: 'Guide my retest' }
const main = { label: 'Your main check' }
const check = { label: 'How will I test this?' }
const compare = { label: 'Compare with last time' }
const earlier = { label: 'My earlier report' }
const draft = { label: 'Bug report for your chat' }
const worked = { text: 'It worked' }
const warning = { text: 'The warning helped' }
const confirm = { text: 'Confirm both checks' }
const cancel = { text: 'Back to checklist' }
const privateText = /sample deck|two sample cards|blank page|unsent edit/i

function current(view: TestPanel) {
  return (view.persisted.workspace.checklist as SavedTask[])[0]
}

async function open() {
  const task = {
    title: 'Reopen cards',
    stage: 'review',
    nextCheck: 'My cards should be visible.',
    checks: { main: 'fail', mistake: 'pending' }
  }
  const view = await mount(panel, {
    host: mockHost({
      results: { 'workspace.readContext': workspace, 'agents.list': { agents: [] } }
    }),
    persisted: {
      workspace: { checklist: [task, { ...task, title: 'Share cards' }] }
    }
  })
  const calls = view.host.calls.length
  await view.press({ text: 'Test this step' })
  return { view, calls }
}

async function keepReport() {
  const { view, calls } = await open()
  await view.toggle({ label: 'It didn’t work' })
  await view.type({ label: 'What did you do?' }, 'Opened sample deck')
  assert.equal(view.find(start), null)
  await view.type({ label: 'What did you expect?' }, 'Two sample cards')
  await view.type({ label: 'What happened instead?' }, 'Blank page')
  await view.press({ type: 'Button', text: 'Prepare bug report' })
  await view.type(draft, 'Unsent edit', { replace: true })
  await view.press({ text: 'Return to Building' })
  await view.press({ text: 'Keep my report' })
  await view.press({ text: 'I have a preview to test' })
  return { view, calls }
}

async function finish(view: TestPanel, calls: number) {
  assert.equal(privateText.test(JSON.stringify(view.persisted)), false)
  assert.equal(privateText.test(JSON.stringify(view.host.calls)), false)
  assert.equal(view.host.calls.length, calls)
  assert.deepEqual(view.refusals, [])
  assert.deepEqual(view.errors, [])
  await view.unmount()
}

test('compare, cancel and retry preserve the original observations and the edited report', async () => {
  const { view, calls } = await keepReport()
  const before = JSON.stringify(view.persisted)
  await view.press(start)
  assert.equal(view.find({ ...check, type: 'Textarea' })?.props.rows, 3)
  assert.equal(view.find({ text: 'Draft a test request' }), null)
  await view.toggle(compare)
  assert.ok(view.find({ text: 'What you tried: Opened sample deck' }))
  assert.ok(view.find({ text: 'You expected: Two sample cards' }))
  assert.ok(view.find({ text: 'You saw: Blank page' }))
  await view.press(worked)
  assert.equal(view.find(confirm), null)
  await view.press(warning)
  assert.ok(view.find(confirm))
  await view.press(cancel)
  assert.equal(JSON.stringify(view.persisted), before)
  assert.equal(view.find(main)?.props.value, 'fail')
  await view.toggle(earlier)
  assert.equal(view.find(draft)?.props.value, 'Unsent edit')
  await view.press(start)
  assert.ok(view.find(worked))
  assert.equal(view.find(confirm), null)
  await finish(view, calls)
})

test('failed retests record the failing step, keep the task open and leave its report intact', async () => {
  const { view, calls } = await keepReport()
  await view.press(start)
  await view.press({ text: 'Same problem' })
  assert.ok(view.find({ text: 'The problem is still there' }))
  assert.deepEqual(current(view).checks, { main: 'fail', mistake: 'pending' })
  await view.press({ text: 'Try again' })
  await view.press(worked)
  await view.press({ text: 'Different problem' })
  assert.ok(view.find({ text: 'Something else went wrong' }))
  assert.deepEqual(current(view).checks, { main: 'pass', mistake: 'fail' })
  assert.equal(current(view).stage, 'review')
  assert.equal(view.find(confirm), null)
  await view.press({ text: 'Return to Building' })
  assert.equal(current(view).stage, 'active')
  await view.toggle(earlier)
  assert.equal(view.find(draft)?.props.value, 'Unsent edit')
  await view.press({ text: 'I have a preview to test' })
  assert.deepEqual(current(view).checks, { main: 'pending', mistake: 'fail' })
  await finish(view, calls)
})

test('only two fresh passes and confirmation verify the task and clear its report', async () => {
  const { view, calls } = await keepReport()
  const before = JSON.stringify(view.persisted)
  await view.press(start)
  await view.press(worked)
  await view.press(warning)
  await view.press({ text: 'Try again' })
  assert.equal(view.find(confirm), null)
  await view.press(worked)
  assert.equal(view.find(confirm), null)
  await view.press(warning)
  assert.equal(JSON.stringify(view.persisted), before)
  await view.press(confirm)
  assert.ok(view.find({ text: 'You verified “Reopen cards”.' }))
  assert.deepEqual(current(view).checks, { main: 'pass', mistake: 'pass' })
  assert.equal(current(view).stage, 'done')
  assert.equal(current(view).live, undefined)
  await view.press({ text: 'Reopen for testing' })
  assert.equal(view.find(earlier), null)
  assert.equal(view.find(start), null)
  await finish(view, calls)
})

test('without a report the retest starts fresh and editing its goal invalidates confirmation', async () => {
  const { view, calls } = await open()
  await view.press(start)
  assert.equal(view.find(compare), null)
  await view.press(worked)
  await view.press(warning)
  assert.ok(view.find(confirm))
  await view.type(check, 'Try reopening on a phone.', { replace: true })
  assert.equal(view.find(confirm), null)
  assert.equal(view.find(main)?.props.value, 'fail')
  await view.press(start)
  assert.ok(view.find(worked))
  await finish(view, calls)
})

test('a retest in progress cannot follow a task or project switch, even on return', async () => {
  for (const project of [false, true]) {
    const { view, calls } = await keepReport()
    const before = JSON.stringify(view.persisted)
    await view.press(start)
    await view.press(worked)
    await view.press(warning)
    assert.ok(view.find(confirm))
    assert.equal(view.host.calls.length, calls)
    let expectedCalls = calls
    if (project) {
      for (const context of [{ ...workspace, workspaceId: 'folder:other' }, workspace]) {
        view.host.respond('workspace.readContext', context)
        await view.emit('workspace.changed', { context })
        const reads = view.host.calls.slice(expectedCalls)
        assert.deepEqual(
          reads.map(({ method }) => method),
          ['workspace.readContext', 'agents.list', 'workspace.readContext']
        )
        for (const { params } of reads) {
          assert.deepEqual(params, {})
        }
        expectedCalls += reads.length
        assert.equal(view.find(confirm), null)
        assert.equal(privateText.test(JSON.stringify(view.tree())), false)
      }
      await view.press({ text: 'Test this step' })
    } else {
      const feature = { label: 'Feature to work on' }
      const options = view.find(feature)?.props.options as { value: string }[]
      await view.select(feature, options[1].value)
      assert.equal(view.find(confirm), null)
      assert.equal(view.find(earlier), null)
      await view.select(feature, options[0].value)
    }
    assert.equal(view.find(confirm), null)
    assert.equal(view.find(earlier), null)
    await view.press(start)
    assert.ok(view.find(worked))
    assert.equal(view.find(compare), null)
    assert.equal(JSON.stringify(view.persisted), before)
    await finish(view, expectedCalls)
  }
})

const observation = { label: 'What did you see this time?' }
const prepare = { text: 'Draft a chat update' }
const update = { label: 'Retest update for your chat' }
const lock = { text: 'Get ready to drag' }
const latest = 'The spinner never stopped.'

test('a chat update names the failed check and outcome but includes only the new observation', async () => {
  for (const mistake of [false, true]) {
    for (const text of ['Same problem', 'Different problem']) {
      const { view, calls } = await keepReport()
      await view.press(start)
      if (mistake) {
        await view.press(worked)
      }
      await view.press({ text })
      const failed = JSON.stringify(view.persisted)
      assert.equal(current(view).stage, 'review')
      assert.equal(current(view).checks?.[mistake ? 'mistake' : 'main'], 'fail')
      await view.type(observation, latest)
      assert.equal(view.find(update), null)
      await view.press(prepare)
      const message = String(view.find(update)?.props.value)
      assert.ok(message.toLowerCase().includes(text.toLowerCase()))
      assert.match(message, mistake ? /\bmistake\b/i : /\bmain\b/i)
      assert.ok(message.includes(latest))
      assert.equal(/Reopen cards|My cards should be visible/i.test(message), false)
      assert.equal(privateText.test(message), false)
      await view.press({ text: 'Discard update' })
      assert.equal(view.find(update), null)
      assert.equal(view.find(observation)?.props.value, '')
      assert.ok(view.find(prepare)?.disabled)
      await view.press(cancel)
      await view.toggle(earlier)
      assert.equal(view.find(draft)?.props.value, 'Unsent edit')
      assert.equal(JSON.stringify(view.persisted), failed)
      await finish(view, calls)
    }
  }
})

test('blank and private text block both retest draft creation and preparation for drag', async () => {
  const { view, calls } = await open()
  await view.press(start)
  await view.press({ text: 'Same problem' })
  const failed = JSON.stringify(view.persisted)
  assert.equal(view.find({ ...observation, type: 'Textarea' })?.props.maxLength, 240)
  assert.ok(view.find(prepare)?.disabled)
  const blocked = ['  ', 'token=sample', 'C:\\Users\\demo', 'Check /home/sample']
  for (const value of blocked) {
    await view.type(observation, value, { replace: true })
    assert.ok(view.find(prepare)?.disabled)
    assert.equal(view.find(update), null)
  }
  await view.type(observation, latest, { replace: true })
  await view.press(prepare)
  for (const value of blocked) {
    await view.type(update, value, { replace: true })
    assert.ok(view.find(lock)?.disabled)
    assert.equal(view.find({ text: 'Edit draft' }), null)
  }
  const edited = 'The spinner stayed on screen for a minute.'
  await view.type(update, edited, { replace: true })
  await view.press(lock)
  assert.equal(view.find(update)?.props.value, edited)
  assert.equal(view.find(lock), null)
  assert.equal(JSON.stringify(view.persisted), failed)
  await view.press({ text: 'Edit draft' })
  await view.type(update, ' Please investigate.')
  assert.equal(view.find(update)?.props.value, `${edited} Please investigate.`)
  await view.press({ text: 'Discard update' })
  assert.equal(view.find(observation)?.props.value, '')
  assert.equal(JSON.stringify(view.persisted), failed)
  await finish(view, calls)
})

test('leaving a prepared update keeps the old report and failed check for the next build', async () => {
  const { view, calls } = await keepReport()
  await view.press(start)
  await view.press(worked)
  await view.press({ text: 'Different problem' })
  await view.type(observation, latest)
  await view.press(prepare)
  await view.press(lock)
  await view.press({ text: 'Return to Building' })
  assert.equal(current(view).stage, 'active')
  assert.deepEqual(current(view).checks, { main: 'pending', mistake: 'fail' })
  await view.toggle(earlier)
  assert.equal(view.find(draft)?.props.value, 'Unsent edit')
  assert.equal(JSON.stringify(view.persisted).includes(latest), false)
  await view.press({ text: 'I have a preview to test' })
  await view.press(start)
  await view.press({ text: 'Same problem' })
  assert.equal(view.find(observation)?.props.value, '')
  assert.equal(view.find(update), null)
  await finish(view, calls)
})

test('a new attempt or a different task cannot inherit a retest update', async () => {
  const { view, calls } = await open()
  const feature = { label: 'Feature to work on' }
  const options = view.find(feature)?.props.options as { value: string }[]
  await view.press(start)
  await view.press({ text: 'Same problem' })
  const failed = JSON.stringify(view.persisted)
  await view.type(observation, latest)
  await view.press({ text: 'Try again' })
  await view.press({ text: 'Different problem' })
  assert.equal(view.find(observation)?.props.value, '')
  await view.type(observation, latest)
  await view.press(prepare)
  await view.press(lock)
  for (const option of [options[1], options[0]]) {
    await view.select(feature, option.value)
    assert.equal(JSON.stringify(view.tree()).includes(latest), false)
    await view.press(start)
    await view.press({ text: 'Same problem' })
    assert.equal(view.find(update), null)
    assert.equal(view.find(observation)?.props.value, '')
    assert.equal(view.find({ text: 'Edit draft' }), null)
  }
  assert.equal(JSON.stringify(view.persisted), failed)
  await finish(view, calls)
})
