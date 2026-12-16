import { atom, Button, Checkbox, Collapsible, read, Select, set, Stack, Text, Textarea } from 'orca'
import { canLink, prerequisite } from './briefing'
import type { SavedTask } from './feature-records'
import { keep, saving } from './workspace-save'

const checks = [
  [
    'journey',
    'I finished the main task',
    'Start from the link you plan to share. With sample data, try the whole task on a device your tester uses.'
  ],
  [
    'privacy',
    'Only the right people can see the result',
    'Check what a signed-out visitor and a test account can see. If you’re unsure, pause and ask for a privacy review.'
  ],
  [
    'effects',
    'Testing won’t charge or contact real people',
    'Confirm payments, invitations and emails are off or use test accounts only.'
  ],
  [
    'help',
    'My tester knows how to reach me',
    'Put a contact method beside the trial link. Ask where they got stuck, without asking for private details.'
  ],
  [
    'recovery',
    'I know how to stop the trial',
    'Name who can turn off access or restore the last working version, and how to reach them.'
  ]
] as const
type Key = (typeof checks)[number][0]
const outcomes = [
  { value: 'waiting', label: 'Waiting for feedback' },
  { value: 'alone', label: 'Finished without help' },
  { value: 'help', label: 'Finished with help' },
  { value: 'stuck', label: 'Couldn’t finish' },
  { value: 'risk', label: 'Unexpected charge, message or private data' }
]
const pauses = [
  { value: 'unknown', label: 'Not sure yet' },
  { value: 'start', label: 'Finding where to start' },
  { value: 'middle', label: 'Doing the task' },
  { value: 'end', label: 'Knowing it worked' }
]
type Trial = { feature: number; outcome: string; pause: string }
type Review = { features: number[]; confirmed: Key[]; trial?: Trial }
const invitation = atom<string | null>(null)
const saved = atom<Review | null>('launchReview', null, { persist: 'workspace' })
const current = atom<Review | null>(null)

function store(review: Review | null) {
  set(invitation, null)
  set(current, review)
  keep(saved, review)
}
export function resetLaunch(clear = false) {
  set(invitation, null)
  if (clear) {
    store(null)
    return
  }
  const value = saving() ? read(saved) : null
  const valid =
    value &&
    Array.isArray(value.features) &&
    value.features.length <= 10 &&
    Array.isArray(value.confirmed) &&
    value.confirmed.length <= checks.length &&
    value.confirmed.every((key) => checks.some(([k]) => k === key)) &&
    (value.trial === undefined ||
      (value.trial &&
        value.features.includes(value.trial.feature) &&
        outcomes.some((o) => o.value === value.trial?.outcome) &&
        pauses.some((p) => p.value === value.trial?.pause)))
  set(current, valid ? value : null)
}
function scope(tasks: SavedTask[]) {
  return tasks.filter((t) => t.stage !== 'idea')
}
function matches(review: Review, tasks: SavedTask[]) {
  return (
    review.features.length === tasks.length &&
    tasks.every((t, i) => t.stage === 'done' && t.featureId && t.featureId === review.features[i])
  )
}
export function refreshLaunch(tasks: SavedTask[], changed?: SavedTask) {
  const review = read(current)
  if (
    review &&
    (!matches(review, scope(tasks)) ||
      (changed?.featureId && review.features.includes(changed.featureId)))
  ) {
    store(null)
  }
}
function nextStep(tasks: SavedTask[]) {
  const failed = tasks.find((t) => t.checks?.main === 'fail' || t.checks?.mistake === 'fail')
  if (failed) {
    return `Retest “${failed.title}” in Build with me after a fix. A check failed.`
  }
  const included = scope(tasks)
  if (!included.length) {
    return 'Choose one thing a tester should be able to do. Add it to To build in Edit features.'
  }
  for (const task of included) {
    if (!task.requires) {
      continue
    }
    const prior = prerequisite(tasks, task)
    if (!prior || !canLink(tasks, task, prior)) {
      return `Check the missing or circular prerequisite for “${task.title}” in Product Map.`
    }
    if (prior.stage === 'idea') {
      return `“${task.title}” needs “${prior.title}”. Move that idea to To build or correct the link in Product Map.`
    }
  }
  const open = included.filter(
    (t) => t.stage !== 'done' && (!t.requires || prerequisite(tasks, t)?.stage === 'done')
  )
  const decision = open.find((t) => t.stage === 'stuck')
  if (decision) {
    return `Resolve the decision about “${decision.title}” in Build with me.`
  }
  const test = open.find((t) => t.stage === 'review')
  if (test) {
    return `Try “${test.title}” in Build with me before you share it.`
  }
  if (open.length) {
    return `Finish “${open[0].title}” in Build with me, or move it to Ideas if it can wait.`
  }
  return null
}

export function sharingPause(tasks: SavedTask[]) {
  const result = read(current)?.trial?.outcome
  if (result === 'risk') {
    return 'Stop the trial. Review the unexpected charge, message or data exposure before sharing.'
  }
  const blocker = nextStep(tasks)
  if (blocker) {
    return blocker
  }
  return result === 'help' || result === 'stuck'
    ? 'Review your tester’s feedback in Ready to Launch? before inviting anyone else.'
    : null
}
function advice(trial?: Trial) {
  if (!trial) {
    return 'Invite one trusted tester. Choose one task they can try with sample data.'
  }
  switch (trial.outcome) {
    case 'risk':
      return 'Stop the trial and pause sharing. Contact the person responsible for access or billing. Don’t paste private details here.'
    case 'waiting':
      return 'Ask “What do you think you can do here?” Give them time to try before explaining.'
    case 'alone':
      return 'They finished on their own. Ask what nearly stopped them. One person’s success isn’t a public launch decision.'
    default:
      switch (trial.pause) {
        case 'start':
          return 'Make the first action easier to find. Try a button named for the result, like “Create a card”.'
        case 'middle':
          return 'Try the same step with sample data. If it breaks, reopen the feature and prepare a bug report in Build with me.'
        case 'end':
          return 'Show the result immediately. For example, after saving a card, show it in the list.'
        default:
          return 'Ask “Where did you first pause, and what did you expect to happen?”'
      }
  }
}
type BoardProps = { tasks: SavedTask[]; append: (rows: SavedTask[]) => void }
function Improvement({ tasks, append, trial }: { trial: Trial } & BoardProps) {
  const source = tasks.find((t) => t.featureId === trial.feature)
  const proposal = [
    ['start', 'Make the first step clear', 'A new tester finds the first action without a hint.'],
    [
      'middle',
      'Simplify the difficult step',
      'A new tester completes the difficult step with sample data and no help.'
    ],
    [
      'end',
      'Make success visible',
      'A new tester can tell what changed without asking if it worked.'
    ]
  ].find(([where]) => where === trial.pause)
  if (!proposal || !source) {
    return null
  }
  const [, action, nextCheck] = proposal
  const label = `${action}: ${source.title}`
  const title = label.length > 60 ? `${label.slice(0, 59).replace(/[\uD800-\uDBFF]$/, '')}…` : label
  const blocked = trial.outcome === 'stuck'
  const decision = `${blocked ? 'Fix first: tester couldn’t finish' : 'Improve next: tester needed help'}. ${pauses.find((p) => p.value === trial.pause)?.label}.`
  const duplicate = tasks.some((t) => t.title.trim().toLowerCase() === title.toLowerCase())
  return (
    <Stack gap="xs">
      <Text weight="semibold">What should we build next?</Text>
      <Text tone={blocked ? 'warning' : 'neutral'}>{decision}</Text>
      <Text weight="medium">{title}</Text>
      <Text>Retest: {nextCheck}</Text>
      {duplicate ? (
        <Text>This is already on your board. Find it in Edit features.</Text>
      ) : tasks.length >= 10 ? (
        <Text>
          Your board is full. Reopen “{source.title}” in Edit features to work on it there.
        </Text>
      ) : (
        <>
          <Text muted size="xs">
            Adds one linked task and selects it in Build with me. The reason and retest stay on the
            task. Launch checks and this trial reset.
          </Text>
          <Button
            size="sm"
            onPress={() =>
              append([
                {
                  title,
                  stage: 'next',
                  requires: trial.feature,
                  section: source.section,
                  decision,
                  nextCheck
                }
              ])
            }
          >
            Add to Build Board
          </Button>
        </>
      )}
    </Stack>
  )
}
function FirstTrial({ review, tasks, append }: { review: Review } & BoardProps) {
  const trial = review.trial
  const draft = read(invitation)
  const waiting = trial?.outcome === 'waiting'
  const friction = trial?.outcome === 'help' || trial?.outcome === 'stuck'
  const title = tasks.find((t) => t.featureId === trial?.feature)?.title
  return (
    <Stack gap="sm">
      <Text weight="semibold">First trial</Text>
      {!trial ? (
        <Select
          label="What should they try?"
          placeholder="Choose a verified feature"
          options={scope(tasks).map((t) => ({ value: String(t.featureId), label: t.title }))}
          onChange={(v) => {
            const feature = Number(v)
            if (review.features.includes(feature)) {
              store({ ...review, trial: { feature, outcome: 'waiting', pause: 'unknown' } })
            }
          }}
        />
      ) : (
        <>
          <Text>{title}</Text>
          {waiting && (
            <>
              <Text muted size="xs">
                Edit the task in everyday language. Copy it before changing the result. Add the link
                yourself outside the Guide. Nothing is sent.
              </Text>
              <Textarea
                label="Invitation to copy"
                rows={5}
                maxLength={600}
                value={
                  draft ??
                  `Could you try this with made-up details? Task: ${title}. Please tell me where you paused and what you expected. No private information, please.`
                }
                onChange={(v) => set(invitation, v.slice(0, 600))}
              />
            </>
          )}
          <Select
            label="How did it go?"
            value={trial.outcome}
            options={outcomes}
            onChange={(outcome) => {
              if (outcomes.some((o) => o.value === outcome)) {
                store({ ...review, trial: { feature: trial.feature, outcome, pause: 'unknown' } })
              }
            }}
          />
          {friction && (
            <>
              <Select
                label="Where did they pause?"
                value={trial.pause}
                options={pauses}
                onChange={(pause) => {
                  if (pauses.some((p) => p.value === pause)) {
                    store({
                      ...review,
                      trial: { feature: trial.feature, outcome: trial.outcome, pause }
                    })
                  }
                }}
              />
              <Improvement tasks={tasks} trial={trial} append={append} />
            </>
          )}
          {trial.outcome !== 'risk' && (
            <Button
              size="sm"
              variant="outline"
              onPress={() => store({ features: review.features, confirmed: review.confirmed })}
            >
              Clear trial result
            </Button>
          )}
        </>
      )}
      <Text size="xs" muted>
        Only the feature choice, outcome and point of difficulty follow your saving preference.
        Invitation edits are temporary. Restarting checks clears this trial.
      </Text>
    </Stack>
  )
}
export function LaunchReview({ tasks, append }: BoardProps) {
  const included = scope(tasks)
  const blocker = nextStep(tasks)
  const review = read(current)
  const done = review && matches(review, included) ? review.confirmed : []
  const next = checks.find(([key]) => !done.includes(key))
  const trial = !blocker && !next ? review?.trial : undefined
  const pause = trial && ['risk', 'stuck', 'help'].includes(trial.outcome)
  const status = blocker
    ? 'Hold off on sharing'
    : next
      ? `${checks.filter(([k]) => done.includes(k)).length} of ${checks.length} checks`
      : pause
        ? 'Pause sharing'
        : trial
          ? `First trial · ${outcomes.find((o) => o.value === trial.outcome)?.label}`
          : 'Small trial checklist complete'
  return (
    <Collapsible title="Ready to Launch?" description={status}>
      <Stack gap="sm">
        <Text
          weight="semibold"
          tone={
            blocker || pause
              ? 'warning'
              : next || trial?.outcome === 'waiting'
                ? 'neutral'
                : 'success'
          }
        >
          {blocker ?? (next ? `Next: ${next[2]}` : advice(trial))}
        </Text>
        <Text muted size="xs">
          Build Board · {included.filter((t) => t.stage === 'done').length} of {included.length}{' '}
          verified. Ideas can wait unless they’re needed or have a failed check.
        </Text>
        {!blocker && (
          <>
            {!next && review && <FirstTrial review={review} tasks={tasks} append={append} />}
            {checks.map(([key, label, hint]) => (
              <Stack gap="xs" key={key}>
                <Checkbox
                  label={label}
                  checked={done.includes(key)}
                  onChange={(checked) =>
                    store({
                      features: included.map((t) => Number(t.featureId)),
                      confirmed: checks
                        .map(([k]) => k)
                        .filter((k) => (k === key ? checked : done.includes(k)))
                    })
                  }
                />
                {next?.[0] !== key && !done.includes(key) && (
                  <Text muted size="xs">
                    {hint}
                  </Text>
                )}
              </Stack>
            ))}
            {done.length > 0 && (
              <Button size="sm" variant="outline" onPress={() => store(null)}>
                Start checks over
              </Button>
            )}
          </>
        )}
        <Text muted size="xs">
          Based on your answers, not an inspection of your app. Nothing is published or marked live.
          Start over if your preview changes.
        </Text>
      </Stack>
    </Collapsible>
  )
}
