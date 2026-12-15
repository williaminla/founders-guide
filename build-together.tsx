import {
  atom,
  Button,
  Checkbox,
  Collapsible,
  Input,
  read,
  Select,
  set,
  Stack,
  Text,
  Textarea
} from 'orca'
import {
  stages,
  owners,
  sharedGoal,
  tester,
  expected,
  preview,
  items,
  resetTest,
  coordination,
  update
} from './task-board'
import { keep, saving } from './workspace-save'

const fields = [
  { key: 'goal', label: 'Project goal', example: 'Customers can reschedule without calling us.' },
  {
    key: 'decisions',
    label: 'Decisions we made',
    example: 'Keep the original booking until the new time is confirmed.'
  },
  {
    key: 'roles',
    label: 'Who owns what?',
    example: 'I handle the calendar. My partner tests reminders.'
  },
  { key: 'questions', label: 'Open questions', example: 'How late can a customer reschedule?' }
] as const
type Key = (typeof fields)[number]['key']
type Notes = Record<Key, string>
const empty: Notes = { goal: '', decisions: '', roles: '', questions: '' }
const memory = atom<Notes | null>('projectMemory', null, { persist: 'workspace' })
const notes = atom<Notes>(empty)
const included = atom<Key[]>([])

export function resetNotes(clear = false) {
  if (clear) {
    keep(memory, null)
  }
  const old = saving() ? read(memory) : null
  set(notes, valid(old) ? { ...old } : empty)
  set(included, [])
  set(preview, null)
}

function valid(value: unknown): value is Notes {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== fields.length) {
    return false
  }
  return fields.every(({ key }) => {
    const text = (value as Notes)[key]
    return typeof text === 'string' && text.length <= 240
  })
}

export function projectGoal() {
  return read(sharedGoal).trim() || read(notes).goal.trim()
}

function ProjectMemory() {
  const saved = saving() ? read(memory) : null
  const draft = read(notes)
  const any = fields.some(({ key }) => draft[key].trim())
  return (
    <Collapsible
      title="Project memory"
      description={saving() ? 'Workspace notes' : 'Temporary notes'}
    >
      <Stack gap="sm">
        <Text>Leave out private details. Nothing syncs with a partner.</Text>
        {saved !== null && !valid(saved) && (
          <Text tone="warning">
            Saved notes are unreadable. Clear the saved copy to start over.
          </Text>
        )}
        {fields.map(({ key, label, example }) => (
          <Textarea
            key={key}
            rows={2}
            maxLength={240}
            label={label}
            placeholder={example}
            value={draft[key]}
            onChange={(value) => {
              const next = { ...read(notes), [key]: value.slice(0, 240) }
              set(notes, next)
              if (saved === null || valid(saved)) {
                keep(memory, next)
              }
              set(
                included,
                read(included).filter((k) => k !== key)
              )
              set(preview, null)
            }}
          />
        ))}
        {(any || saved !== null) && (
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              resetNotes(true)
            }}
          >
            Clear project notes
          </Button>
        )}
      </Stack>
    </Collapsible>
  )
}

export function BuildTogether() {
  const tasks = read(items)
  const goal = read(sharedGoal)
  const draft = read(preview)
  const selected = tasks.filter((t) => t.owner)
  const overlap = coordination(selected)
  const reviewer = owners.find((o) => o.value === read(tester))?.label
  const result = read(expected).trim()
  const available = fields.filter(({ key }) => read(notes)[key].trim())
  const sharing = read(included)
  return (
    <Collapsible title="Build Together · Preview">
      <Stack gap="sm">
        <ProjectMemory />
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
        {selected.length > 0 && (
          <Text muted size="xs">
            Use the same area name for related tasks. Only matching names are compared, not code.
          </Text>
        )}
        {tasks.map((t) => (
          <Stack key={t.id} gap="xs">
            <Select
              label={t.title}
              value={t.owner ?? 'skip'}
              options={[{ value: 'skip', label: 'Leave out' }, ...owners]}
              onChange={(v) => {
                if (v === 'skip' && selected.length === 1) {
                  resetTest()
                }
                update(t.id, v === 'skip' ? { owner: undefined, area: undefined } : { owner: v })
              }}
            />
            {t.owner && t.stage !== 'done' && (
              <Input
                label={`Area for ${t.title}`}
                placeholder="e.g. Checkout"
                maxLength={32}
                value={t.area ?? ''}
                onChange={(v) => update(t.id, { area: v.slice(0, 32) })}
              />
            )}
          </Stack>
        ))}
        {overlap && <Text tone="warning">Possible overlap: {overlap}</Text>}
        {selected.length > 0 && (
          <Stack gap="xs">
            <Select
              label="Who will test it?"
              options={[
                { value: 'unassigned', label: 'Not decided' },
                ...owners.slice(0, 2),
                { value: 'both', label: 'Both of us' }
              ]}
              value={read(tester)}
              onChange={(v) => {
                set(tester, v)
                set(preview, null)
              }}
            />
            <Input
              label="What should happen?"
              value={read(expected)}
              maxLength={150}
              placeholder="A test booking sends one confirmation"
              onChange={(v) => {
                set(expected, v.slice(0, 150))
                set(preview, null)
              }}
            />
            <Text muted size="xs">
              Only the tasks you chose and the details above go into the draft. These team notes are
              temporary.
            </Text>
          </Stack>
        )}
        {available.length > 0 && (
          <Stack gap="xs">
            <Text weight="medium">Include in this handoff</Text>
            {available.map(({ key, label }) => (
              <Checkbox
                key={key}
                label={label}
                description={read(notes)[key]}
                checked={sharing.includes(key)}
                onChange={(checked) => {
                  const rest = read(included).filter((k) => k !== key)
                  set(included, checked ? [...rest, key] : rest)
                  set(preview, null)
                }}
              />
            ))}
          </Stack>
        )}
        <Button
          size="sm"
          disabled={!goal.trim() || !selected.length}
          onPress={() => {
            const lines = selected.map(
              (t) =>
                `- ${owners.find((o) => o.value === t.owner)?.label}: ${t.title} (${stages.find((s) => s.value === t.stage)?.label})${t.stage !== 'done' && t.area?.trim() ? ` · ${t.area.trim()}` : ''}`
            )
            set(
              preview,
              [
                `Our goal: ${goal.trim()}`,
                ...available
                  .filter(({ key }) => sharing.includes(key))
                  .map(({ key, label }) => `${label}: ${read(notes)[key].trim()}`),
                ...lines,
                ...(overlap ? [overlap] : []),
                'Before we start: what depends on another task? What can we do separately?',
                `Tester: ${read(tester) === 'both' ? 'Both of us' : (reviewer ?? 'Still to decide')}`,
                result ? `Expected result: ${result}` : 'What should we see when we test it?'
              ].join('\n')
            )
            set(included, [])
          }}
        >
          Prepare handoff
        </Button>
        {draft !== null && (
          <Stack gap="xs">
            <Textarea
              label="Review before sharing"
              rows={8}
              maxLength={3600}
              value={draft}
              onChange={(v) => set(preview, v.slice(0, 3600))}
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
