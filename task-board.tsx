import { atom, Button, Collapsible, Input, read, Row, Select, set, Stack, Text } from 'orca'
import type { Report } from './briefing'

const stages = [
  { value: 'next', label: 'To do' },
  { value: 'active', label: 'In progress' },
  { value: 'stuck', label: 'Needs a decision' },
  { value: 'review', label: 'Check results' },
  { value: 'done', label: 'I verified it' }
]

type Task = { id: number; title: string; stage: string; slot?: number }
const items = atom<Task[]>([])
const title = atom('')
let sequence = 0

export function resetBoard() {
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
  set(
    items,
    read(items).map((t) => (t.id === id ? { ...t, ...patch } : t))
  )
}

export function TaskBoard({ agents }: { agents: Report[] }) {
  const tasks = read(items)
  const open = tasks.filter((t) => t.stage !== 'done')
  const next = ['stuck', 'review', 'active', 'next']
    .map((s) => open.find((t) => t.stage === s))
    .find(Boolean)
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
        <Text muted size="xs">
          Your checklist, not agent instructions. Temporary: switching projects, losing access or
          closing the panel can clear it. Leave out private details.
        </Text>
        {next && <Text weight="medium">Focus first: {next.title}</Text>}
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
              <Text weight="medium">{t.title}</Text>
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
                  You decide when to mark this task verified.
                </Text>
              )}
              <Row>
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() =>
                    set(
                      items,
                      read(items).filter((item) => item.id !== t.id)
                    )
                  }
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
