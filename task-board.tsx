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
import { dailyBrief, dayKey, focusTask, prerequisite, sharedAreas, type Report } from './briefing'

import { keep, saving } from './workspace-save'

import { BuildBoard, ProductMap } from './product-map'
import { BuildWithMe, chooseBuild } from './build-with-me'
import { FirstVersion, resetPlan, NewFeature } from './first-version'
import { stages, validList, snapshot, validDays, type SavedTask } from './feature-records'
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

type Day = { day: string; done: string[]; open: number; blocked: number }
const history = atom<Day[]>('briefings', [], { persist: 'workspace' })
const removed = atom<SavedTask[]>('removed', [], { persist: 'workspace' })
function previousDays() {
  return validDays(read(history))
}
function record() {
  if (!saving() || !validList(read(saved))) {
    return
  }
  const rows = snapshot(read(items))
  const day = dayKey()
  const done = rows.filter((t) => t.verifiedDay === day).map((t) => t.title)
  const open = rows.filter((t) => t.stage !== 'done').length
  const blocked = rows.filter((t) => t.stage === 'stuck').length
  keep(saved, rows)
  keep(
    history,
    [{ day, done, open, blocked }, ...previousDays().filter((d) => d.day !== day)].slice(0, 7)
  )
}
export function resetBoard(clear = false) {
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
  set(preview, null)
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
    (patch.stage === 'done' &&
      task.requires &&
      prerequisite(read(items), task)?.stage !== 'done') ||
    (patch.live && task.stage !== 'done')
  ) {
    return
  }
  set(preview, null)
  if (patch.stage) {
    if (patch.stage !== 'done') {
      patch.live = undefined
    }
    patch.verifiedDay = patch.stage === 'done' ? dayKey() : undefined
  }
  set(
    items,
    read(items).map((t) => (t.id === id ? { ...t, ...patch } : t))
  )
  if (patch.stage || 'live' in patch) {
    record()
  }
}

function editDetails(id: number, patch: Partial<SavedTask>) {
  set(
    items,
    read(items).map((t) => (t.id === id ? { ...t, ...patch } : t))
  )
  if (saving() && validList(read(saved))) {
    keep(saved, snapshot(read(items)))
  }
}

export function DailyBriefing({ agents }: { agents: Report[] }) {
  const tasks = read(items)
  const days = saving() ? previousDays() : []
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
          append={(rows) => {
            const additions = rows.map((row) => ({ ...row, id: ++sequence }))
            set(items, [...tasks, ...additions])
            chooseBuild(additions[0].id)
            featureSequence += rows.length
            set(preview, null)
            record()
          }}
        />
      )}
      {!invalid && <BuildWithMe tasks={tasks} update={update} edit={editDetails} />}
      {tasks.length > 0 && <ProductMap tasks={tasks} edit={editDetails} />}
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
            <NewFeature
              add={(value) => {
                if (!value || read(items).length >= 10) {
                  return
                }
                set(preview, null)
                set(items, [
                  ...read(items),
                  { id: ++sequence, featureId: ++featureSequence, title: value, stage: 'next' }
                ])
                record()
              }}
            />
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
                    (s) =>
                      s.value !== 'done' ||
                      t.stage === 'done' ||
                      !t.requires ||
                      prerequisite(tasks, t)?.stage === 'done'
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
                      disabled={!!t.requires && prerequisite(tasks, t)?.stage !== 'done'}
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
                      set(preview, null)
                      set(
                        items,
                        read(items).filter((item) => item.id !== t.id)
                      )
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
