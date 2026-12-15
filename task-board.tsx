import {
  atom,
  Button,
  Collapsible,
  Heading,
  Input,
  Progress,
  read,
  Row,
  Select,
  Separator,
  set,
  Stack,
  Text,
  Textarea
} from 'orca'
import { dailyBrief, dayKey, focusTask, type ChecklistEntry, type Report } from './briefing'

const stages = [
  { value: 'next', label: 'To do' },
  { value: 'active', label: 'In progress' },
  { value: 'stuck', label: 'Needs a decision' },
  { value: 'review', label: 'Check results' },
  { value: 'done', label: 'I verified it' }
]

type Task = ChecklistEntry & { id: number; slot?: number; owner?: string }
const owners = [
  { value: 'me', label: 'Me' },
  { value: 'partner', label: 'Partner' },
  { value: 'both', label: 'Decide together' }
]
const sharedGoal = atom('')
const preview = atom<string | null>(null)
const items = atom<Task[]>([])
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

export function resetBoard() {
  set(sharedGoal, '')
  set(preview, null)
  set(items, [])
  set(title, '')
}

export function syncBoard(agents: Report[]) {
  const slots = new Set(agents.map((a) => a.slot))
  set(
    items,
    read(items).map((t) => (t.slot && !slots.has(t.slot) ? { ...t, slot: undefined } : t))
  )
}

function update(id: number, patch: Partial<Task>) {
  set(preview, null)
  if (patch.stage) {
    patch.verifiedDay = patch.stage === 'done' ? dayKey() : undefined
  }
  set(
    items,
    read(items).map((t) => (t.id === id ? { ...t, ...patch } : t))
  )
}

export function DailyBriefing({ agents }: { agents: Report[] }) {
  const tasks = read(items)
  const copy = read(saved)
  const fromSaved = !tasks.length && validList(copy) && copy.length > 0
  const list = fromSaved ? copy : tasks
  const day = dailyBrief(list, agents)
  return (
    <Stack gap="sm">
      <Heading level={1}>Daily briefing</Heading>
      <Text muted size="xs">
        {day.today} · {fromSaved ? 'Last saved checklist' : 'Current checklist'} and Orca status
      </Text>
      <Text weight="semibold">What to do next</Text>
      <Text size="md">{day.next}</Text>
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
      {fromSaved && (
        <Text muted size="xs">
          Open My tasks and restore the list to update it.
        </Text>
      )}
      {!validList(copy) && (
        <Text tone="warning">Couldn’t read the saved checklist. Check My tasks.</Text>
      )}
      <Separator />
    </Stack>
  )
}

export function BuildTogether() {
  const tasks = read(items)
  const goal = read(sharedGoal)
  const draft = read(preview)
  const selected = tasks.filter((t) => t.owner)
  return (
    <Collapsible title="Build Together · Preview">
      <Stack gap="sm">
        <Text>
          Agree on one outcome. Pick an owner for each task you want to include. Nothing is sent or
          synced.
        </Text>
        <Input
          label="Shared goal"
          value={goal}
          placeholder="A customer can reschedule a booking"
          maxLength={100}
          onChange={(v) => {
            set(sharedGoal, v.slice(0, 100))
            set(preview, null)
          }}
        />
        {!tasks.length && <Text>Add your first task in My tasks above.</Text>}
        {tasks.map((t) => (
          <Select
            key={t.id}
            label={t.title}
            value={t.owner ?? 'skip'}
            options={[{ value: 'skip', label: 'Leave out' }, ...owners]}
            onChange={(v) => update(t.id, { owner: v === 'skip' ? undefined : v })}
          />
        ))}
        <Button
          size="sm"
          disabled={!goal.trim() || !selected.length}
          onPress={() => {
            const lines = selected.map(
              (t) =>
                `- ${owners.find((o) => o.value === t.owner)?.label}: ${t.title} (${stages.find((s) => s.value === t.stage)?.label})`
            )
            set(
              preview,
              [
                `Our goal: ${goal.trim()}`,
                ...lines,
                'Before we start: what depends on another task? What can we do separately?',
                'Before we finish: who will test the result, and what should they see?'
              ].join('\n')
            )
          }}
        >
          Prepare handoff
        </Button>
        {draft !== null && (
          <Stack gap="xs">
            <Textarea
              label="Review before sharing"
              rows={8}
              maxLength={1600}
              value={draft}
              onChange={(v) => set(preview, v.slice(0, 1600))}
            />
            <Text muted size="xs">
              Remove private details and copy manually. Changing the plan clears this draft.
            </Text>
            <Button size="sm" variant="outline" onPress={() => set(preview, null)}>
              Discard draft
            </Button>
          </Stack>
        )}
      </Stack>
    </Collapsible>
  )
}

export function TaskBoard({ agents }: { agents: Report[] }) {
  const tasks = read(items)
  const stored = read(saved)
  const valid = validList(stored)
  const hasCopy = valid && stored.length > 0
  const matches = hasCopy && JSON.stringify(snapshot(tasks)) === JSON.stringify(snapshot(stored))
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
          This list doesn’t start agents. Unsaved tasks can disappear when you leave. Keep private
          details out.
        </Text>
        {(tasks.length > 0 || hasCopy || !valid) && (
          <Stack gap="xs">
            <Text size="xs" muted>
              {!valid
                ? 'Saved list unreadable. Clear the saved copy to start fresh.'
                : matches
                  ? 'Saved for this workspace. Chat links and partner choices are temporary.'
                  : hasCopy
                    ? `${stored.length} saved. Changes are not saved automatically.`
                    : 'Optional: save names, statuses and verification dates in this Orca workspace.'}
            </Text>
            <Row wrap gap="xs">
              {valid && tasks.length > 0 && !matches && (
                <Button
                  size="sm"
                  variant="outline"
                  onPress={() => set(saved, snapshot(read(items)))}
                >
                  {hasCopy ? 'Replace saved list' : 'Save checklist'}
                </Button>
              )}
              {hasCopy && tasks.length === 0 && (
                <Button
                  size="sm"
                  onPress={() => {
                    const copy = read(saved)
                    if (!read(items).length && validList(copy)) {
                      set(
                        items,
                        snapshot(copy).map((t) => ({ ...t, id: ++sequence }))
                      )
                      set(preview, null)
                    }
                  }}
                >
                  Restore checklist
                </Button>
              )}
              {(hasCopy || !valid) && (
                <Button size="sm" variant="ghost" onPress={() => set(saved, [])}>
                  Clear saved copy
                </Button>
              )}
            </Row>
          </Stack>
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
                    set(preview, null)
                    set(
                      items,
                      read(items).filter((item) => item.id !== t.id)
                    )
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
