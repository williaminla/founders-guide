import {
  atom,
  Box,
  Button,
  Checkbox,
  Collapsible,
  Input,
  Progress,
  read,
  Select,
  set,
  Stack,
  Text
} from 'orca'
import { keep, saving } from './workspace-save'

type Role = { value: string; name: string; job: string }
const examples = [
  'Help a new builder find the first step in Founder’s Guide.',
  'Make my sign-up button easier to find.',
  'Make it obvious when a change is saved.'
]
type Mission = {
  page: number
  goal: string
  roles: string[]
  group: boolean
  decision: string
  result: string
}
const blank: Mission = { page: 0, goal: '', roles: [], group: false, decision: '', result: '' }
const saved = atom<Mission | null>('firstMission', null, { persist: 'workspace' })
const active = atom(blank)
function valid(m: Mission) {
  return (
    m &&
    Object.keys(m).length === 6 &&
    typeof m.goal === 'string' &&
    m.goal.length <= 120 &&
    Array.isArray(m.roles) &&
    m.roles.length <= 3 &&
    new Set(m.roles).size === m.roles.length &&
    m.roles.every((r) => ['design', 'build', 'review'].includes(r)) &&
    typeof m.group === 'boolean' &&
    ['', 'revise', 'accept'].includes(m.decision) &&
    ['', 'passed', 'failed'].includes(m.result) &&
    (!m.group || (m.roles.length === 3 && !!m.goal.trim())) &&
    (!m.decision || m.group) &&
    (!m.result || m.decision === 'accept') &&
    Number.isInteger(m.page) &&
    m.page >= 0 &&
    m.page <= step(m)
  )
}
function step(m: Mission) {
  if (!m.goal.trim()) {
    return 0
  }
  if (m.roles.length < 3) {
    return 1
  }
  if (!m.group) {
    return 2
  }
  if (m.decision !== 'accept') {
    return 3
  }
  return m.result ? 5 : 4
}
export function resumeMission(clear = false) {
  if (clear) {
    keep(saved, null)
  }
  const value = saving() && !clear ? read(saved) : null
  const m = value && valid(value) ? value : blank
  set(active, m)
}
function save(m: Mission) {
  if (!valid(m)) {
    return
  }
  set(active, m)
  keep(saved, m)
}
export function missionLabel() {
  const m = read(active)
  if (m.page === 5) {
    return m.result === 'passed' ? 'First mission complete' : 'Retest needed'
  }
  return m.goal.trim()
    ? `Resume mission · ${m.page + 1} of 5`
    : 'First mission · Build your first AI team'
}
export function FirstMission({ roles }: { roles: Role[] }) {
  const m = read(active)
  const i = m.page
  const stored = saving() ? read(saved) : null
  if (stored !== null && !valid(stored)) {
    return (
      <Text tone="warning">
        Saved mission unreadable. Try private mode to start without replacing it.
      </Text>
    )
  }
  const title = [
    'Choose one small thing to improve',
    'Find your three helpers',
    'Bring the team together',
    'Decide on one change',
    'Try the result yourself'
  ][i]
  const changeGoal = (goal: string) =>
    save({
      ...m,
      goal: goal.slice(0, 120),
      group: !!goal.trim() && m.group,
      decision: '',
      result: ''
    })
  return (
    <Stack gap="sm">
      {i < 5 && (
        <>
          <Progress label={`Build My Team · Step ${i + 1} of 5`} value={(i + 1) * 20} />
          <Text weight="semibold" size="md">
            {title}
          </Text>
        </>
      )}
      {i === 0 && (
        <>
          <Text>Start here. Pick an example or write your own.</Text>
          <Select
            label="Try an example"
            placeholder="Choose a starting point"
            options={examples.map((value) => ({ value, label: value }))}
            onChange={(v) => {
              if (examples.includes(v)) {
                changeGoal(v)
              }
            }}
          />
          <Input
            label="What should be easier?"
            placeholder="Make the sign-up button easier to find"
            value={m.goal}
            maxLength={120}
            onChange={changeGoal}
          />
          <Text muted size="xs">
            Leave out private details. Nothing is sent to bots.
          </Text>
        </>
      )}
      {i > 0 && <Text>Goal: {m.goal}</Text>}
      {i === 1 && (
        <>
          <Text>Open Bots in Orca. Check the helpers you have. I can’t see them.</Text>
          <Button
            size="sm"
            variant="outline"
            onPress={() => save({ ...m, roles: roles.map((r) => r.value), group: true, page: 3 })}
          >
            I checked all three in one group
          </Button>
          {roles.map((r) => (
            <Stack gap="xs" key={r.value}>
              <Checkbox
                label={r.name}
                checked={m.roles.includes(r.value)}
                onChange={(on) =>
                  save({
                    ...m,
                    roles: on ? [...m.roles, r.value] : m.roles.filter((v) => v !== r.value),
                    group: false,
                    decision: '',
                    result: ''
                  })
                }
              />
              {!m.roles.includes(r.value) && (
                <Collapsible title={`Set up a ${r.name}`}>
                  <Text>
                    Bots → + → New bot. Name it, choose your agent and project. Check its
                    permissions. These words are just instructions:
                  </Text>
                  <Text muted>{r.job}</Text>
                </Collapsible>
              )}
            </Stack>
          ))}
          <Text>
            {m.roles.length === 3
              ? 'All roles accounted for. Reuse your group if you have one.'
              : `${3 - m.roles.length} remaining. You can use Codex for all three.`}
          </Text>
        </>
      )}
      {i === 2 && (
        <>
          <Text>
            Open your group. Don’t have one? Go to Bots → + → New group. Name it, pick your three
            helpers and select Create.
          </Text>
          <Text>
            Example: Founder’s Guide Team has Guide Designer, Guide Builder and Guide Reviewer.
          </Text>
          <Checkbox
            label="I checked the group and all three members"
            checked={m.group}
            onChange={(group) => save({ ...m, group, decision: '', result: '' })}
          />
        </>
      )}
      {i === 3 && (
        <>
          <Text>
            Check the group chat first. No plan yet? Read this, then send it yourself to @everyone:
          </Text>
          <Box background="muted" padding="sm" radius="md">
            <Text>
              Goal: {m.goal} Designer: identify one confusing moment. Builder: propose the smallest
              change. Reviewer: give me a test and expected result. Text only. No tools or edits.
              Wait for my decision.
            </Text>
          </Box>
          <Text>
            Do you know what will change and how to test it? Your choice here won’t start work.
          </Text>
          <Select
            label="My decision"
            placeholder="Review the plan first"
            value={m.decision || undefined}
            options={[
              { value: 'revise', label: 'Ask for a smaller plan' },
              { value: 'accept', label: 'I chose one change and a test' }
            ]}
            onChange={(decision) => save({ ...m, decision, result: '' })}
          />
          {m.decision === 'revise' && (
            <Text>
              Ask: “What can we leave out? Show one change and one way to test it.” Review the reply
              before continuing.
            </Text>
          )}
        </>
      )}
      {i === 4 && (
        <>
          <Text>
            Check what your Builder can do. Ask only the Builder to make the change and show it to
            you. Don’t publish.
          </Text>
          <Text>Try the Reviewer’s test with pretend data. Did it work?</Text>
          <Button
            size="sm"
            onPress={() => {
              save({ ...m, result: 'passed', page: 5 })
            }}
          >
            I tested it and it helped
          </Button>
          <Button
            size="sm"
            variant="outline"
            onPress={() => {
              save({ ...m, result: 'failed', page: 5 })
            }}
          >
            I tested it and it needs work
          </Button>
        </>
      )}
      {i === 5 &&
        (m.result === 'passed' ? (
          <Text tone="success">
            Mission complete. You chose a change and tested it yourself. Update the Build Board
            separately. Nothing was marked live.
          </Text>
        ) : (
          <Text tone="warning">
            Retest needed. Tell your Builder what you expected and what happened. After a fix, go
            back and repeat the same test.
          </Text>
        ))}
      {i < 4 && (
        <Button size="sm" disabled={step(m) <= i} onPress={() => save({ ...m, page: i + 1 })}>
          Continue
        </Button>
      )}
      {i > 0 && (
        <Button size="sm" variant="outline" onPress={() => save({ ...m, page: i - 1, result: '' })}>
          {i === 5 && m.result === 'failed' ? 'Try the test again' : 'Back one step'}
        </Button>
      )}
      {m.goal && (
        <Collapsible title="Restart mission">
          <Text>Clear only this checklist and goal? Your bots and board won’t change.</Text>
          <Button size="sm" onPress={() => resumeMission(true)}>
            Clear mission progress
          </Button>
        </Collapsible>
      )}
    </Stack>
  )
}
