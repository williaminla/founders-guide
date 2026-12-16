import { atom, Box, Button, Collapsible, read, Select, set, Stack, Text } from 'orca'
import { paths } from './quest-deck'
import { CreationStory, resetStory } from './creation-story'
import { Council, resetCouncil } from './founder-council'
import { Simulator, resetSimulator } from './founder-simulator'
import { keep, saving } from './workspace-save'
import { focusTask } from './briefing'
import type { SavedTask } from './feature-records'
import { sharingPause } from './launch-review'

const signals = ['tried', 'returned', 'paid', 'saved'] as const
type Signal = (typeof signals)[number]
type Progress = {
  path: string
  steps: Record<string, number>
  evidence?: Partial<Record<Signal, string>>
}
const answers = [
  { value: 'unknown', label: 'Unknown' },
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' }
]
const questions: Record<Signal, string> = {
  tried: 'Has anyone else tried it?',
  returned: 'Did anyone come back on their own?',
  paid: 'Has anyone paid?',
  saved: 'Did it save you time on a repeat run?'
}
const blank: Progress = { path: '', steps: {} }
const saved = atom<Progress | null>('adventure', null, { persist: 'workspace' })
const current = atom(blank)
function valid(p: Progress) {
  return (
    p &&
    Object.keys(p).every((k) => ['path', 'steps', 'evidence'].includes(k)) &&
    (p.evidence === undefined ||
      (p.evidence &&
        typeof p.evidence === 'object' &&
        !Array.isArray(p.evidence) &&
        Object.entries(p.evidence).every(
          ([k, v]) => signals.some((s) => s === k) && answers.some((a) => a.value === v)
        ))) &&
    paths.some((x) => x.value === p.path) &&
    p.steps &&
    typeof p.steps === 'object' &&
    !Array.isArray(p.steps) &&
    Object.entries(p.steps).every(
      ([key, n]) => paths.some((x) => x.value === key) && Number.isInteger(n) && n >= 0 && n <= 6
    )
  )
}
export function resumeAdventure(clear = false) {
  resetStory()
  resetCouncil()
  resetSimulator()
  if (clear) {
    keep(saved, null)
  }
  const p = !clear && saving() ? read(saved) : null
  set(current, p && valid(p) ? p : blank)
}
function update(p: Progress) {
  if (valid(p)) {
    set(current, p)
    keep(saved, p)
  }
}
function reality(p: Progress) {
  const evidence = p.evidence ?? {}
  if (['life', 'automate'].includes(p.path)) {
    if (evidence.saved === 'yes') {
      return 'Keep the shortcut. Try it on a less predictable day before adding more.'
    }
    if (evidence.saved === 'no') {
      return 'Count setup and cleanup. Which step costs more time than it saves?'
    }
    return 'Time the old routine and the new one on the same example.'
  }
  if (p.path === 'learn') {
    return 'Predict what happens next, try it and explain the difference without jargon.'
  }
  if (evidence.tried !== 'yes') {
    return 'Find one person to try the main task. Check Ready to Launch? before sharing.'
  }
  if (evidence.returned === 'no') {
    return 'Pause new features. Ask what they used instead the next time the problem came up.'
  }
  if (evidence.returned !== 'yes') {
    return 'Check whether anyone chose to use it a second time without a reminder.'
  }
  if (p.path === 'business' && evidence.paid !== 'yes') {
    return 'Ask a returning user what this replaces and what it costs them today.'
  }
  return 'Find out what brought them back. Protect that moment in your next change.'
}
function practiced(p: Progress) {
  return paths.flatMap((route) =>
    route.quests.slice(0, Math.floor((p.steps[route.value] ?? 0) / 3)).map((q) => q.skill)
  )
}
function Reality({ p, tasks }: { p: Progress; tasks: SavedTask[] }) {
  const pause = tasks.length ? sharingPause(tasks) : null
  const skills = practiced(p)
  const fields: Signal[] =
    p.path === 'learn'
      ? []
      : ['life', 'automate'].includes(p.path)
        ? ['saved']
        : p.path === 'business'
          ? ['tried', 'returned', 'paid']
          : ['tried', 'returned']
  const verified = tasks.filter((t) => t.stage === 'done')
  return (
    <>
      <Collapsible
        title="Reality Meter"
        description={`${verified.length} verified · ${verified.filter((t) => t.live).length} marked live`}
      >
        <Stack gap="sm">
          <Text>
            Build Board · You verified {verified.length} of {tasks.length} features. This doesn’t
            tell us if people use them.
          </Text>
          <Text muted size="xs">
            Your observations across this project. No analytics or names. Leave anything uncertain
            as Unknown.
          </Text>
          {fields.map((key) => (
            <Select
              key={key}
              label={questions[key]}
              options={answers}
              value={p.evidence?.[key] ?? 'unknown'}
              onChange={(value) => {
                const evidence = { ...p.evidence, [key]: value }
                if (key === 'tried' && value !== 'yes') {
                  delete evidence.returned
                }
                if (key === 'returned' && value === 'yes') {
                  evidence.tried = 'yes'
                }
                update({ ...p, evidence })
              }}
            />
          ))}
          <Text weight="semibold">{pause ?? reality(p)}</Text>
        </Stack>
      </Collapsible>
      <Collapsible title="Founder Superpowers" description={`${skills.length} skills practiced`}>
        <Stack gap="xs">
          <Text muted size="xs">
            Each completed quest marks a skill you practiced, not a grade.
          </Text>
          {paths.map((route) => (
            <Text key={route.value} muted={!p.steps[route.value]}>
              {route.label} ·{' '}
              {route.quests
                .map((q) => (skills.includes(q.skill) ? `✓ ${q.skill}` : q.skill))
                .join(' → ')}
            </Text>
          ))}
        </Stack>
      </Collapsible>
    </>
  )
}
export function Adventure({ tasks }: { tasks: SavedTask[] }) {
  const stored = saving() ? read(saved) : null
  if (stored !== null && !valid(stored)) {
    return (
      <Text tone="warning">
        Saved quest progress is unreadable. It hasn’t been replaced. Try a private session to
        explore quests.
      </Text>
    )
  }
  const p = read(current)
  const path = paths.find((x) => x.value === p.path)
  const n = p.steps[p.path] ?? 0
  const quest = path?.quests[Math.floor(n / 3)]
  const move = (step: number) => update({ ...p, steps: { ...p.steps, [p.path]: step } })
  const focus = focusTask(tasks)
  const summary = quest
    ? `${quest.name} · ${n % 3}/3`
    : path
      ? 'Both quests complete'
      : 'Choose your adventure'
  return (
    <Collapsible title="Founder Quests" description={summary}>
      <Stack gap="sm">
        <Select
          label="Choose your adventure"
          placeholder="What would make this worthwhile?"
          options={paths.map(({ value, label }) => ({ value, label }))}
          value={p.path || undefined}
          onChange={(path) => {
            resetSimulator()
            resetCouncil()
            resetStory()
            update({ ...p, path })
          }}
        />
        {!path ? (
          <Text>Try one small experiment. Switch paths whenever you like. No streaks to lose.</Text>
        ) : (
          <>
            {n >= 3 && (
              <Text tone="success">
                {n === 6 ? 'Both quests complete' : 'First quest complete'} ·{' '}
                {path.quests
                  .slice(0, Math.floor(n / 3))
                  .map((q) => q.skill)
                  .join(' + ')}
              </Text>
            )}
            {quest ? (
              <Box background="muted" padding="sm" radius="md">
                <Stack gap="sm">
                  <Text muted size="xs">
                    Quest {Math.floor(n / 3) + 1} of 2 · About {quest.minutes} min · {quest.skill}
                  </Text>
                  <Text weight="semibold">{quest.name}</Text>
                  {focus && (
                    <Text muted size="xs">
                      Try it with “{focus.title}” from your board.
                    </Text>
                  )}
                  {quest.steps.map((step, i) => (
                    <Text
                      key={step}
                      weight={i === n % 3 ? 'semibold' : 'regular'}
                      muted={i !== n % 3}
                    >
                      {i < n % 3 ? '✓ ' : i === n % 3 ? 'Now: ' : 'Then: '}
                      {step}
                    </Text>
                  ))}
                  <Button size="sm" onPress={() => move(n + 1)}>
                    {n % 3 === 2 ? 'I finished this quest' : 'I did this step'}
                  </Button>
                </Stack>
              </Box>
            ) : (
              <Text>
                What changed your mind? Use that insight on the Build Board or explore another path.
              </Text>
            )}
            {n > 0 && (
              <Button size="sm" variant="ghost" onPress={() => move(n - 1)}>
                Undo last step
              </Button>
            )}
            <Reality p={p} tasks={tasks} />
            <Simulator feature={focus?.title ?? tasks[0]?.title} />
            <Council />
            <CreationStory tasks={tasks} skills={practiced(p)} />
          </>
        )}
      </Stack>
    </Collapsible>
  )
}
