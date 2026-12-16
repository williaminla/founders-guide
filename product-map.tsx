import {
  atom,
  Box,
  Button,
  Collapsible,
  Grid,
  Heading,
  Input,
  read,
  Select,
  set,
  Stack,
  Text
} from 'orca'
import { canLink, prerequisite, type ChecklistEntry } from './briefing'

import { stages, type SavedTask } from './feature-records'
type Feature = SavedTask & { id: number }

function dependency(tasks: Feature[], task: Feature) {
  if (!task.requires) {
    return ''
  }
  const prior = prerequisite(tasks, task)
  if (!prior) {
    return 'Missing prerequisite · undo removal or choose another'
  }
  return prior.stage === 'done'
    ? `Prerequisite verified: ${prior.title}`
    : `Waiting for: ${prior.title}`
}

export function BuildBoard({ tasks }: { tasks: Feature[] }) {
  if (!tasks.length) {
    return <Text>Add your first feature below. What should someone be able to do?</Text>
  }
  return (
    <Stack gap="sm">
      <Text muted size="xs">
        Your updates · Verified means you tested it. Live means you confirmed people can use it.
      </Text>
      {stages.map((stage) => {
        const rows = tasks.filter((t) => t.stage === stage.value)
        if (!rows.length) {
          return null
        }
        return (
          <Stack key={stage.value} gap="xs">
            <Text
              weight="semibold"
              tone={
                stage.value === 'stuck' ? 'warning' : stage.value === 'done' ? 'success' : 'neutral'
              }
            >
              {stage.label} · {rows.length}
            </Text>
            {rows.map((t) => (
              <Stack key={t.id} gap="xs">
                <Text>
                  {t.title}
                  {t.live ? ' · Live' : ''}
                </Text>
                {t.requires && (
                  <Text size="xs" muted>
                    {dependency(tasks, t)}
                  </Text>
                )}
              </Stack>
            ))}
          </Stack>
        )
      })}
    </Stack>
  )
}

const places = [
  [
    'garden',
    '🌱 Garden',
    'Ideas to grow',
    'Pick the smallest idea you could try in one afternoon.'
  ],
  [
    'workshop',
    '🛠 Workshop',
    'Planned or building',
    'Open Build with me to plan the next small change.'
  ],
  [
    'lab',
    '🧪 Lab',
    'Ready to test',
    'Try a sample in Build with me. What happens if you make a mistake?'
  ],
  [
    'block',
    '🚧 Detour',
    'Needs attention',
    'Resolve the decision or prerequisite before moving forward.'
  ],
  ['museum', '🏛 Museum', 'Verified by you', 'Open Ready to Launch? before inviting someone.'],
  ['town', '🏡 Town', 'Marked live by you', 'Check the Reality Meter. Available doesn’t mean used.']
] as const
const district = atom('workshop')
export function resetMap() {
  set(district, 'workshop')
}
function location(tasks: Feature[], t: Feature) {
  const prior = prerequisite(tasks, t)
  if (
    t.stage === 'stuck' ||
    t.checks?.main === 'fail' ||
    t.checks?.mistake === 'fail' ||
    (t.requires && (!prior || prior.stage !== 'done' || !canLink(tasks, t, prior)))
  ) {
    return 'block'
  }
  if (t.stage === 'done') {
    return t.live ? 'town' : 'museum'
  }
  if (t.stage === 'review') {
    return 'lab'
  }
  return t.stage === 'idea' ? 'garden' : 'workshop'
}
function LivingMap({ tasks }: { tasks: Feature[] }) {
  const districts = places.map(([id, name, meaning, hint]) => ({
    id,
    name,
    meaning,
    hint,
    rows: tasks.filter((t) => location(tasks, t) === id)
  }))
  const chosen =
    districts.find((d) => d.id === read(district) && d.rows.length) ??
    districts.find((d) => d.rows.length)
  if (!chosen) {
    return null
  }
  return (
    <Collapsible
      title="Living Product Map"
      description={`${districts.filter((d) => d.rows.length).length} of 6 places active`}
    >
      <Stack gap="sm">
        <Text muted size="xs">
          Explore a place. Features move when you update your board.
        </Text>
        <Grid columns={2} gap="xs">
          {districts.map((d) => (
            <Button
              key={d.id}
              size="sm"
              variant={d === chosen ? 'outline' : 'ghost'}
              disabled={!d.rows.length}
              onPress={() => set(district, d.id)}
            >
              {d.name} · {d.rows.length}
            </Button>
          ))}
        </Grid>
        <Box background="muted" padding="sm" radius="md" gap="xs">
          <Text weight="semibold">
            {chosen.name} · {chosen.meaning}
          </Text>
          {chosen.rows.map((t) => (
            <Stack key={t.id} gap="xs">
              <Text>
                {t.title} · {stages.find((s) => s.value === t.stage)?.label}
              </Text>
              {t.requires && (
                <Text muted size="xs">
                  {dependency(tasks, t)}
                </Text>
              )}
              {t.verifiedDay && (
                <Text muted size="xs">
                  Verified {t.verifiedDay}
                </Text>
              )}
              {t.nextCheck && (
                <Text muted size="xs">
                  Try: {t.nextCheck}
                </Text>
              )}
            </Stack>
          ))}
          <Text>{chosen.hint}</Text>
        </Box>
      </Stack>
    </Collapsible>
  )
}
export function ProductMap({
  tasks,
  edit
}: {
  tasks: Feature[]
  edit: (id: number, patch: Pick<ChecklistEntry, 'section' | 'requires'>) => void
}) {
  const areas = new Map<string, Feature[]>()
  for (const t of tasks) {
    const key = t.section?.trim().toLowerCase() || ''
    const group = areas.get(key) ?? []
    group.push(t)
    areas.set(key, group)
  }
  return (
    <Collapsible title="Product Map" description="Group features and choose what comes first">
      <Stack gap="sm">
        <LivingMap tasks={tasks} />
        <Text>
          Give related features the same area, like Accounts. Choose one feature to verify first if
          another depends on it.
        </Text>
        {[...areas].map(([key, group]) => (
          <Stack gap="xs" key={key || ' '}>
            <Heading level={3}>{group[0].section?.trim() || 'No area yet'}</Heading>
            {group.map((t) => (
              <Stack gap="xs" key={t.id}>
                <Text>
                  {t.title} · {stages.find((s) => s.value === t.stage)?.label}
                  {t.live ? ' · Live' : ''}
                </Text>
                {t.requires && (
                  <Text size="xs" muted>
                    {dependency(tasks, t)}
                  </Text>
                )}
              </Stack>
            ))}
          </Stack>
        ))}
        {tasks.map((t) => {
          const choices = tasks.filter((other) => canLink(tasks, t, other))
          const missing = t.requires && !choices.some((other) => other.featureId === t.requires)
          return (
            <Collapsible key={t.id} title={`Map: ${t.title}`}>
              <Input
                label={`Product area for ${t.title}`}
                placeholder="Accounts"
                maxLength={32}
                value={t.section ?? ''}
                onChange={(v) => edit(t.id, { section: v.slice(0, 32) })}
              />
              <Select
                label={`Verify before ${t.title}`}
                value={String(t.requires ?? 0)}
                options={[
                  { value: '0', label: 'No prerequisite' },
                  ...(missing ? [{ value: String(t.requires), label: 'Unavailable' }] : []),
                  ...choices.map((c) => ({ value: String(c.featureId), label: c.title }))
                ]}
                onChange={(v) => {
                  if (v === '0' || choices.some((c) => String(c.featureId) === v)) {
                    edit(t.id, { requires: Number(v) || undefined })
                  }
                }}
              />
            </Collapsible>
          )
        })}
      </Stack>
    </Collapsible>
  )
}
