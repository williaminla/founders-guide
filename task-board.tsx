import {
  atom,
  Button,
  Collapsible,
  Heading,
  Checkbox,
  read,
  Row,
  Select,
  Separator,
  set,
  Stack,
  Text
} from 'orca'
import { noteLimit, TaskNotes } from './task-notes'
import { dailyBrief, dayKey, focusTask, sharedAreas, type Report } from './briefing'

import { keep, saving } from './workspace-save'
import { BuildBoard, ProductMap, resetMap } from './product-map'
import { BuildWithMe, chooseBuild } from './build-with-me'
import { FirstVersion, resetPlan, NewFeature } from './first-version'
import { resetReport } from './guided-test'
import { LaunchReview, resetLaunch, refreshLaunch } from './launch-review'
import {
  stages,
  validList,
  snapshot,
  validDays,
  type Day,
  recordDay,
  canVerify,
  revised,
  type SavedTask
} from './feature-records'
export { stages }

type Task = SavedTask & { id: number; slot?: number; owner?: string; area?: string }
export const owners = [
  { value: 'me', label: 'Me' },
  { value: 'partner', label: 'Partner' },
  { value: 'both', label: 'Decide together' }
]
export const sharedGoal = atom('')
export const tester = atom('unassigned')
export const expected = atom('')
export const preview = atom<string | null>(null)
export const items = atom<Task[]>([])

const saved = atom<SavedTask[]>('checklist', [], { persist: 'workspace' })
let sequence = 0
let featureSequence = 0
const history = atom<Day[]>('briefings', [], { persist: 'workspace' })
const removed = atom<SavedTask[]>('removed', [], { persist: 'workspace' })
function record() {
  refreshLaunch(read(items))
  if (!saving() || !validList(read(saved))) {
    return
  }
  const rows = snapshot(read(items))
  keep(saved, rows)
  keep(history, recordDay(rows, dayKey(), read(history)))
}
export function resetBoard(clear = false) {
  resetMap()
  resetLaunch(clear)
  resetPlan(clear)
  chooseBuild()
  if (clear) {
    keep(saved, [])
    keep(history, [])
    keep(removed, [])
  }
  const old = saving() ? read(saved) : []
  set(sharedGoal, '')
  resetTest()
  const trash = saving() ? read(removed) : []
  const rows = validList(old) ? snapshot(old) : []
  featureSequence = Math.max(
    0,
    ...[...rows, ...(validList(trash) ? trash : [])].flatMap((t) => [
      t.featureId ?? 0,
      t.requires ?? 0
    ])
  )
  set(
    items,
    rows.map((t) => ({ ...t, featureId: t.featureId ?? ++featureSequence, id: ++sequence }))
  )
}

export function resetTest() {
  set(tester, 'unassigned')
  set(expected, '')
  set(preview, null)
}

export function coordination(tasks: Task[]) {
  const areas = sharedAreas(tasks.filter((t) => t.stage !== 'done'))
  return areas.length
    ? `You both have tasks in ${areas.join(', ')}. Agree who edits first and who checks the result.`
    : ''
}

export function syncBoard(agents: Report[]) {
  const slots = new Set(agents.map((a) => a.slot))
  set(
    items,
    read(items).map((t) => (t.slot && !slots.has(t.slot) ? { ...t, slot: undefined } : t))
  )
}

export function update(id: number, patch: Partial<Task>) {
  const task = read(items).find((t) => t.id === id)
  if (
    !task ||
    (patch.stage === 'done' && !canVerify(read(items), task)) ||
    (patch.live && task.stage !== 'done')
  ) {
    return
  }
  set(preview, null)
  if (patch.stage) {
    resetReport(id, patch.stage)
    if (patch.stage !== 'done') {
      patch.live = undefined
    }
    patch.verifiedDay = patch.stage === 'done' ? dayKey() : undefined
  }
  revise(id, patch)
  if (patch.stage || 'live' in patch) {
    record()
  }
}

function revise(id: number, patch: Partial<Task>) {
  set(
    items,
    read(items).map((t) => (t.id === id ? revised(t, patch) : t))
  )
}
export function editDetails(id: number, patch: Partial<SavedTask>) {
  if ('nextCheck' in patch) {
    resetReport(id, 'check')
  }
  revise(id, patch)
  if ('nextCheck' in patch || 'requires' in patch) {
    const changed = read(items).find((t) => t.id === id)
    refreshLaunch(read(items), changed)
  }
  if (saving() && validList(read(saved))) {
    keep(saved, snapshot(read(items)))
  }
}

export function DailyBriefing({ agents }: { agents: Report[] }) {
  const tasks = read(items)
  const days = saving() ? validDays(read(history)) : []
  const day = dailyBrief(tasks, agents)
  return (
    <Stack gap="sm">
      <Text muted size="xs">
        {day.today} · Current checklist and Orca status
      </Text>
      <Stack gap="xs">
        <Text weight="medium">What you verified</Text>
        <Text>
          {day.accomplished ? `Today: ${day.accomplished}` : 'No tasks marked verified today.'}
        </Text>
        {day.yesterday && <Text>Yesterday: {day.yesterday}</Text>}
        {day.other && <Text muted>Other or undated: {day.other}</Text>}
        <Text weight="medium">Still open</Text>
        <Text>
          {day.unfinished ||
            (day.blocked ? 'No other tasks listed.' : 'No unfinished tasks listed.')}
        </Text>
        <Text weight="medium">What needs your attention</Text>
        <Text>{day.blocked || 'No blockers reported. Some work may not be visible.'}</Text>
      </Stack>
      {days.length > 0 && (
        <Collapsible title="Checklist history">
          <Text muted size="xs">
            Last seven days with task changes. Counts reflect the last edit each day, not agent
            activity.
          </Text>
          {days.map((d) => (
            <Text key={d.day}>
              {d.day}: {d.open} open, {d.blocked} need a decision. Verified:{' '}
              {d.done.join('; ') || 'none'}.
            </Text>
          ))}
        </Collapsible>
      )}
      {saving() && !validList(read(saved)) && (
        <Text tone="warning">Couldn’t read the saved checklist. Check Edit features.</Text>
      )}
      <Separator />
    </Stack>
  )
}

export function append(rows: SavedTask[], focus = true) {
  const additions = rows.map((row, i) => ({
    ...row,
    featureId: featureSequence + i + 1,
    id: ++sequence
  }))
  const updated = [...read(items), ...additions]
  if (!rows.length || (saving() && !validList(read(saved))) || !validList(updated)) {
    return false
  }
  set(items, updated)
  if (focus) {
    chooseBuild(additions[0].id)
  }
  featureSequence += rows.length
  set(preview, null)
  record()
  return true
}

export function TaskBoard({ agents }: { agents: Report[] }) {
  const tasks = read(items)
  const trash = saving() ? read(removed) : []
  const invalid = saving() && !validList(read(saved))
  const open = tasks.filter((t) => t.stage !== 'done')
  const next = focusTask(tasks)
  const chats = agents.flatMap((a) =>
    a.slot ? [{ value: String(a.slot), label: `${a.name} · Chat ${a.slot}` }] : []
  )
  const full = tasks.length >= 10
  return (
    <Stack gap="sm">
      <Heading level={2}>Build Board</Heading>
      <BuildBoard tasks={tasks} />
      {!invalid && (
        <FirstVersion
          titles={tasks.map((t) => t.title)}
          start={featureSequence + 1}
          append={append}
        />
      )}
      {!invalid && <BuildWithMe tasks={tasks} update={update} edit={editDetails} />}
      {tasks.length > 0 && <ProductMap tasks={tasks} edit={editDetails} />}
      {!invalid && <LaunchReview tasks={tasks} append={append} />}
      <Collapsible
        title="Edit features"
        description={
          tasks.length
            ? `${open.length} open · ${tasks.length - open.length} verified`
            : 'Plan work before you open a chat'
        }
      >
        <Stack gap="sm">
          {tasks.length > 0 && !open.length && (
            <Text tone="success" weight="medium">
              You verified everything on your list. Nice work!
            </Text>
          )}
          {next && <Text weight="medium">Focus first: {next.title}</Text>}
          <Text muted size="xs">
            This list doesn’t start agents. Keep private details out. Chat links and handoff choices
            are temporary.
          </Text>
          {invalid && (
            <Text tone="warning">
              Saved list unreadable. Clear workspace data before saving more tasks.
            </Text>
          )}
          {validList(trash) && trash.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              disabled={full}
              onPress={() => {
                if (read(items).length >= 10) {
                  return
                }
                const restored = snapshot(trash)[0]
                set(items, [
                  ...read(items),
                  {
                    ...restored,
                    featureId: restored.featureId ?? ++featureSequence,
                    id: ++sequence
                  }
                ])
                keep(removed, trash.slice(1))
                set(preview, null)
                record()
              }}
            >
              Undo removal
            </Button>
          )}
          {!full ? (
            <NewFeature add={(title) => append([{ title, stage: 'next' }], false)} />
          ) : (
            <Text>Ten features tracked. Remove a feature to make room.</Text>
          )}
          {tasks.map((t) => {
            const agent = agents.find((a) => a.slot && a.slot === t.slot)
            return (
              <Stack key={t.id} gap="xs">
                <Separator />
                <Text weight="semibold" tone={t.stage === 'done' ? 'success' : 'neutral'}>
                  {t.title}
                </Text>
                <Select
                  label={`My status for ${t.title}`}
                  labelHidden
                  options={stages.filter(
                    (s) => s.value !== 'done' || t.stage === 'done' || canVerify(tasks, t)
                  )}
                  value={t.stage}
                  onChange={(stage) => update(t.id, { stage })}
                />
                {chats.length > 0 && (
                  <Select
                    label={`Chat for ${t.title}`}
                    labelHidden
                    value={String(t.slot ?? 0)}
                    options={[{ value: '0', label: 'No chat linked' }, ...chats]}
                    onChange={(v) => update(t.id, { slot: Number(v) || undefined })}
                  />
                )}
                {agent && (
                  <Text muted size="xs">
                    Orca reports:{' '}
                    {agent.status === 'done' ? 'finished, not verified' : agent.status}.
                    {t.stage === 'done'
                      ? ' You verified this task.'
                      : ' You decide when to mark this task verified.'}
                  </Text>
                )}
                {t.stage === 'done' && (
                  <Checkbox
                    label={`I confirmed ${t.title} is live`}
                    checked={!!t.live}
                    onChange={(live) => update(t.id, { live })}
                  />
                )}
                {t.checks && t.stage !== 'done' && !canVerify(tasks, t) && (
                  <Text tone="warning">Finish testing in Build with me before verifying.</Text>
                )}
                <TaskNotes
                  task={t}
                  edit={(field, value) => editDetails(t.id, { [field]: value.slice(0, noteLimit) })}
                  resume={() => update(t.id, { stage: 'active' })}
                />
                <Row align="center" justify="between" wrap>
                  {t.stage === 'next' || t.stage === 'idea' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      icon="play"
                      onPress={() => update(t.id, { stage: 'active' })}
                    >
                      Mark started
                    </Button>
                  ) : t.stage === 'done' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      icon="check"
                      onPress={() => update(t.id, { stage: 'review' })}
                    >
                      Reopen
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      icon="check"
                      disabled={!canVerify(tasks, t)}
                      onPress={() => update(t.id, { stage: 'done' })}
                    >
                      I verified it
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      if (!invalid) {
                        keep(
                          removed,
                          snapshot([t, ...(validList(trash) ? trash : [])]).slice(0, 10)
                        )
                      }
                      if (t.owner && tasks.filter((item) => item.owner).length === 1) {
                        resetTest()
                      }
                      resetReport(t.id)
                      set(preview, null)
                      const remaining = read(items).filter((item) => item.id !== t.id)
                      set(items, remaining)
                      record()
                    }}
                  >
                    Remove from list
                  </Button>
                </Row>
              </Stack>
            )
          })}
        </Stack>
      </Collapsible>
    </Stack>
  )
}
