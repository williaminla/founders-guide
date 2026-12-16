import { atom, Box, Button, Collapsible, Input, read, set, Stack, Text } from 'orca'
import { keep, saving } from './workspace-save'

const fields = [
  { key: 'area', label: 'What are you building?', example: 'A study tool', limit: 32 },
  { key: 'first', label: 'What can someone do first?', example: 'Create a flashcard', limit: 60 },
  {
    key: 'check',
    label: 'How will you know it works?',
    example: 'Reopen the card and check both sides.',
    limit: 160
  },
  {
    key: 'second',
    label: 'What needs that first step? (optional)',
    example: 'Quiz yourself with saved cards',
    limit: 60
  },
  {
    key: 'later',
    label: 'What can wait? (optional)',
    example: 'Share decks with friends',
    limit: 60
  }
] as const
type Plan = Record<(typeof fields)[number]['key'], string>
const blank: Plan = { area: '', first: '', check: '', second: '', later: '' }
const examples: Plan[] = [
  {
    area: 'Study tool',
    first: 'Create a flashcard',
    check: 'Reopen the card and check both sides.',
    second: 'Quiz yourself with saved cards',
    later: 'Share decks with friends'
  },
  {
    area: 'Portfolio',
    first: 'Show one project',
    check: 'Open the preview on a phone. Can you read the title and see the work?',
    second: 'Browse projects by category',
    later: 'Add a contact form'
  },
  {
    area: 'Daily planner',
    first: 'Add a task',
    check: 'Add one task, reopen the list and check it appears exactly once.',
    second: 'Mark a task complete',
    later: 'Send reminders'
  }
]
const saved = atom<Plan | null>('firstVersion', null, { persist: 'workspace' })
const draft = atom<Plan>(blank)
const added = atom('')
const title = atom('')
export function NewFeature({ add }: { add: (name: string) => void }) {
  return (
    <Stack gap="xs">
      <Input
        label="New feature"
        placeholder="Let people create a profile"
        maxLength={60}
        value={read(title)}
        onChange={(v) => set(title, v.slice(0, 60))}
      />
      <Button
        size="sm"
        disabled={!read(title).trim()}
        onPress={() => {
          add(read(title).trim())
          set(title, '')
        }}
      >
        Add feature
      </Button>
    </Stack>
  )
}
function valid(value: unknown): value is Plan {
  return (
    !!value &&
    typeof value === 'object' &&
    Object.keys(value).length === fields.length &&
    fields.every(
      ({ key, limit }) =>
        typeof (value as Plan)[key] === 'string' && (value as Plan)[key].length <= limit
    )
  )
}
export function resetPlan(clear: boolean) {
  set(title, '')
  if (clear) {
    keep(saved, null)
  }
  const old = saving() ? read(saved) : null
  set(draft, valid(old) ? old : blank)
  set(added, '')
}
function edit(plan: Plan) {
  set(added, '')
  set(draft, plan)
  keep(saved, fields.some((f) => plan[f.key]) ? plan : null)
}

type Entry = {
  title: string
  section: string
  stage: string
  requires?: number
  nextCheck?: string
  featureId: number
}
type Props = { titles: string[]; start: number; append: (rows: Entry[]) => void }

export function FirstVersion({ titles, start, append }: Props) {
  const plan = read(draft)
  const empty = fields.every((f) => !plan[f.key])
  const section = plan.area.trim()
  const first = plan.first.trim()
  const check = plan.check.trim()
  const second = plan.second.trim()
  const later = plan.later.trim()
  const rows: Entry[] = [
    { title: first, section, stage: 'next', featureId: start, nextCheck: check }
  ]
  if (second) {
    rows.push({ title: second, section, stage: 'next', featureId: start + 1, requires: start })
  }
  if (later) {
    rows.push({ title: later, section, stage: 'idea', featureId: start + rows.length })
  }
  const names = titles.map((t) => t.trim().toLowerCase())
  const duplicate = rows.find(
    ({ title }, i) =>
      title &&
      (names.includes(title.toLowerCase()) ||
        rows.slice(0, i).some((r) => r.title.toLowerCase() === title.toLowerCase()))
  )
  const ready = section && first && check
  const free = 10 - titles.length
  const old = saving() ? read(saved) : null
  const completed = read(added)
  if (completed && titles.includes(completed)) {
    return (
      <Stack gap="xs">
        <Text tone="success">
          Plan added. Open Build with me to start “{completed}”.
        </Text>
        <Button size="sm" variant="ghost" onPress={() => set(added, '')}>
          Plan another feature
        </Button>
      </Stack>
    )
  }
  return (
    <Collapsible
      title="Plan a first version"
      description={
        empty
          ? 'Start with one thing people can do'
          : saving()
            ? 'Resume your draft'
            : 'Temporary draft'
      }
    >
      <Stack gap="sm">
        {old !== null && !valid(old) ? (
          <Text tone="warning">This draft can’t be read. Your board is unchanged.</Text>
        ) : (
          <>
            <Text>
              Pick one useful result. Leave out private details.{' '}
              {saving() ? 'Your draft autosaves here.' : 'This draft is temporary.'}
            </Text>
            {empty && (
              <Stack gap="xs">
                <Text weight="medium">Try an example or write your own</Text>
                {examples.map((example) => (
                  <Button
                    key={example.area}
                    variant="outline"
                    size="sm"
                    onPress={() => edit(example)}
                  >
                    {example.area}
                  </Button>
                ))}
              </Stack>
            )}
            {fields.map(({ key, label, limit, example }) => (
              <Input
                key={key}
                label={label}
                value={plan[key]}
                maxLength={limit}
                placeholder={example}
                onChange={(v) => edit({ ...read(draft), [key]: v.slice(0, limit) })}
              />
            ))}
            {first && (
              <Box background="muted" radius="md" padding="sm" gap="xs">
                <Text weight="semibold">Board preview{section ? ` · ${section}` : ''}</Text>
                <Text>Build first: {first}</Text>
                {check && <Text>Check: {check}</Text>}
                {second && <Text>After you verify it: {second}</Text>}
                {later && <Text>Ideas: {later}</Text>}
              </Box>
            )}
            {duplicate && (
              <Text tone="warning">
                “{duplicate.title}” appears twice. Give it a different name or leave it out.
              </Text>
            )}
            {rows.length > free && (
              <Text tone="warning">
                This plan needs {rows.length} spaces. Your board has {free} left.
              </Text>
            )}
            <Button
              size="sm"
              disabled={!ready || !!duplicate || rows.length > free}
              onPress={() => {
                if (!ready || duplicate || rows.length > free || plan !== read(draft)) {
                  return
                }
                append(rows)
                edit(blank)
                set(added, first)
              }}
            >
              Add plan to board
            </Button>
            <Text size="xs" muted>
              Only updates your Guide. No agent starts and nothing is sent.
            </Text>
          </>
        )}
      </Stack>
    </Collapsible>
  )
}
