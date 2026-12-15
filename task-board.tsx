import {
  atom,
  Button,
  Collapsible,
  Input,
  Progress,
  read,
  Row,
  Select,
  Separator,
  set,
  Stack,
  Text
} from 'orca'
import {
  dailyBrief,
  dayKey,
  focusTask,
  sharedAreas,
  type ChecklistEntry,
  type Report
} from './briefing'

import { keep, saving } from './workspace-save'

export const stages = [
  { value: 'next', label: 'To do' },
  { value: 'active', label: 'In progress' },
  { value: 'stuck', label: 'Needs a decision' },
  { value: 'review', label: 'Check results' },
  { value: 'done', label: 'I verified it' }
]

type Task = ChecklistEntry & { id: number; slot?: number; owner?: string; area?: string }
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
type SavedTask = ChecklistEntry
const saved = atom<SavedTask[]>('checklist', [], { persist: 'workspace' })

function snapshot(tasks: readonly SavedTask[]): SavedTask[] {
  return tasks.map(({ title, stage, verifiedDay }) =>
    stage === 'done' && verifiedDay ? { title, stage, verifiedDay } : { title, stage }
  )
}

function validList(value: unknown): value is SavedTask[] {
  return (
    Array.isArray(value) &&
    value.length <= 10 &&
    value.every(
      (t) =>
        t &&
        typeof t.title === 'string' &&
        t.title.trim() &&
        t.title.length <= 60 &&
        (t.verifiedDay === undefined ||
          (typeof t.verifiedDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.verifiedDay))) &&
        stages.some((s) => s.value === t.stage)
    )
  )
}
const title = atom('')
let sequence = 0

type Day = { day: string; done: string[]; open: number; blocked: number }
const history = atom<Day[]>('briefings', [], { persist: 'workspace' })
const removed = atom<SavedTask[]>('removed', [], { persist: 'workspace' })
function previousDays() {
  const days = read(history)
  return Array.isArray(days)
    ? days
        .filter(
          (d) =>
            d &&
            typeof d.day === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(d.day) &&
            Array.isArray(d.done) &&
            d.done.length <= 10 &&
            d.done.every((v: unknown) => typeof v === 'string' && v.length <= 60) &&
            Number.isInteger(d.open) &&
            Number.isInteger(d.blocked)
        )
        .slice(0, 7)
    : []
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
  if (clear) {
    keep(saved, [])
    keep(history, [])
    keep(removed, [])
  }
  const old = saving() ? read(saved) : []
  set(sharedGoal, '')
  resetTest()
  set(preview, null)
  set(items, validList(old) ? snapshot(old).map((t) => ({ ...t, id: ++sequence })) : [])
  set(title, '')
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
  set(preview, null)
  if (patch.stage) {
    patch.verifiedDay = patch.stage === 'done' ? dayKey() : undefined
  }
  set(
    items,
    read(items).map((t) => (t.id === id ? { ...t, ...patch } : t))
  )
  if (patch.stage) {
    record()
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
        <Text tone="warning">Couldn’t read the saved checklist. Check My tasks.</Text>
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
  const verified = tasks.length - open.length
  const started = tasks.filter((t) => t.stage !== 'next').length
  const milestones = started + verified
  const next = focusTask(open)
  const chats = agents.flatMap((a) =>
    a.slot ? [{ value: String(a.slot), label: `${a.name} · Chat ${a.slot}` }] : []
  )
  const name = read(title).trim()
  const full = tasks.length >= 10
  return (
    <Collapsible
      title="My tasks"
      description={
        tasks.length
          ? `${open.length} open · ${tasks.length - open.length} verified`
          : 'Plan work before you open a chat'
      }
    >
      <Stack gap="sm">
        {tasks.length > 0 && (
          <Stack gap="xs">
            <Progress
              label={`Started: ${started} of ${tasks.length} · Verified: ${verified} of ${tasks.length}`}
              value={Math.round((50 * milestones) / tasks.length)}
            />
            {!open.length && (
              <Text tone="success" weight="medium">
                You verified everything on your list. Nice work!
              </Text>
            )}
          </Stack>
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
              set(items, [...read(items), { ...snapshot(trash)[0], id: ++sequence }])
              keep(removed, trash.slice(1))
              set(preview, null)
              record()
            }}
          >
            Undo removal
          </Button>
        )}
        {!full ? (
          <Stack gap="xs">
            <Input
              label="New task"
              placeholder="Try checkout on a phone"
              maxLength={60}
              value={read(title)}
              onChange={(v) => set(title, v.slice(0, 60))}
            />
            <Button
              size="sm"
              disabled={!name}
              onPress={() => {
                const value = read(title).trim()
                if (!value || read(items).length >= 10) {
                  return
                }
                set(preview, null)
                set(items, [...read(items), { id: ++sequence, title: value, stage: 'next' }])
                record()
                set(title, '')
              }}
            >
              Add task
            </Button>
          </Stack>
        ) : (
          <Text>Ten tasks tracked. Remove a task to make room.</Text>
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
                options={stages}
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
                  Orca reports: {agent.status === 'done' ? 'finished, not verified' : agent.status}.
                  {t.stage === 'done'
                    ? ' You verified this task.'
                    : ' You decide when to mark this task verified.'}
                </Text>
              )}
              <Row align="center" justify="between" wrap>
                {t.stage === 'next' ? (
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
                      keep(removed, snapshot([t, ...(validList(trash) ? trash : [])]).slice(0, 10))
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
  )
}
