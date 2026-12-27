import { atom, Box, Button, Collapsible, read, Row, Select, set, Stack, Text, Textarea } from 'orca'
import { passed, type SavedTask, type Checks } from './feature-records'
import { DraftTransfer, RetestUpdate, sensitive, type RetestMessage } from './draft-transfer'

const empty = {
  id: 0,
  steps: '',
  expected: '',
  actual: '',
  draft: null as string | null,
  earlier: false,
  locked: false,
  leaving: false
}
const report = atom(empty)
type TestStep = 'main' | 'mistake' | 'confirm'
type Retry =
  | { id: number; step: TestStep }
  | { id: number; step: 'same' | 'different'; check: keyof Checks; message?: RetestMessage }
const retry = atom<Retry | null>(null)
export function retesting(id: number) {
  return read(retry)?.id === id
}
export function resetReport(id?: number, destination?: string) {
  if (id === undefined || read(retry)?.id === id) {
    set(retry, null)
  }
  const current = read(report)
  if (id !== undefined && id !== current.id) {
    return
  }
  if (
    current.earlier &&
    (destination === 'active' || destination === 'review' || destination === 'check')
  ) {
    set(report, { ...current, locked: false, leaving: false })
    return
  }
  set(report, empty)
}
export function selectReport(id: number) {
  if (read(retry)?.id !== id) {
    set(retry, null)
  }
  if (!id || read(report).id !== id) {
    set(report, empty)
  }
}
function ReportDraft({ data }: { data: typeof empty }) {
  if (data.draft === null) {
    return null
  }
  return (
    <DraftTransfer
      label="Bug report for your chat"
      text={data.draft}
      locked={data.locked}
      lock={(locked) => set(report, { ...data, locked })}
      edit={(v) => set(report, { ...data, draft: v.slice(0, 1200) })}
    />
  )
}
function ReportForm({ task, data }: { task: Props['task']; data: typeof empty }) {
  function change(key: (typeof fields)[number][0], value: string) {
    const current = read(report)
    const previous = current.id === task.id ? current : empty
    set(report, {
      ...previous,
      id: task.id,
      [key]: value.slice(0, 240),
      draft: null,
      locked: false,
      leaving: false
    })
  }
  function prepare() {
    const draft = [
      `Feature: ${task.title}`,
      `Steps: ${data.steps.trim()}`,
      `Expected: ${data.expected.trim()}`,
      `Actual: ${data.actual.trim()}`,
      'Explain the likely cause and suggest the smallest fix and a way to retest. Wait for my approval before editing.'
    ].join('\n\n')
    set(report, { ...data, draft, leaving: false, locked: false })
  }
  const missing = fields.some(([key]) => !data[key].trim())
  const unsafe = sensitive.test(task.title) || fields.some(([key]) => sensitive.test(data[key]))

  return (
    <Stack gap="sm">
      {fields.map(([key, label, placeholder]) => (
        <Textarea
          key={key}
          label={label}
          placeholder={placeholder}
          rows={2}
          maxLength={240}
          value={data[key]}
          onChange={(v) => change(key, v)}
        />
      ))}
      {unsafe && <Text tone="warning">Remove private details from your report or task title.</Text>}
      {data.draft === null ? (
        <Button size="sm" disabled={missing || unsafe} onPress={prepare}>
          Prepare bug report
        </Button>
      ) : (
        <ReportDraft data={data} />
      )}
    </Stack>
  )
}

export function EarlierReport({ task }: { task: Props['task'] }) {
  const id = task.id
  const data = read(report)
  if (!data.earlier || id !== data.id) {
    return null
  }
  return (
    <Collapsible title="My earlier report" description="Temporary · Not the latest test">
      <Stack gap="sm">
        <Text>
          This describes the earlier failure. It clears when you switch tasks, finish this task or
          close the Guide.
        </Text>
        {data.draft !== null ? <ReportDraft data={data} /> : <ReportForm task={task} data={data} />}
        <Button size="sm" variant="ghost" onPress={() => resetReport(id)}>
          Clear report
        </Button>
      </Stack>
    </Collapsible>
  )
}
const options = [
  { value: 'pending', label: 'Not tested' },
  { value: 'pass', label: 'Works' },
  { value: 'fail', label: 'Didn’t work' }
]
const fields = [
  ['steps', 'What did you do?', 'I saved a sample card and reopened it.'],
  ['expected', 'What did you expect?', 'Both sides should show my text.'],
  ['actual', 'What happened instead?', 'The back was blank.']
] as const

type Props = {
  task: SavedTask & { id: number }
  save: (checks: Checks) => void
  move: (stage: string) => void
}
function Retest({ task, save, move, current }: Props & { current: Retry }) {
  const { step } = current
  const previous = read(report)
  const history = previous.id === task.id && previous.earlier ? previous : null
  const go = (next: TestStep) => set(retry, { id: task.id, step: next })
  const problem = (result: 'same' | 'different') => {
    if (step !== 'main' && step !== 'mistake') {
      return
    }
    save({
      main: step === 'main' ? 'fail' : 'pass',
      mistake: step === 'mistake' || task.checks?.mistake === 'fail' ? 'fail' : 'pending'
    })
    set(retry, { id: task.id, step: result, check: step })
  }
  const broken = step === 'same' || step === 'different'
  const draft = broken && current.message?.kind === 'draft' ? current.message : null
  return (
    <Stack gap="sm">
      <Box background="muted" radius="md" padding="sm" gap="xs">
        {step === 'main' && (
          <>
            <Text weight="semibold">1 of 2 · Try the same steps</Text>
            <Text>Use sample data in the updated preview. Did you get the result above?</Text>
            {history && (
              <Collapsible title="Compare with last time">
                {history.steps.trim() && <Text>What you tried: {history.steps}</Text>}
                {history.expected.trim() && <Text>You expected: {history.expected}</Text>}
                {history.actual.trim() && <Text>You saw: {history.actual}</Text>}
              </Collapsible>
            )}
            <Text weight="medium">What happened this time?</Text>
            <Button size="sm" onPress={() => go('mistake')}>
              It worked
            </Button>
          </>
        )}
        {step === 'mistake' && (
          <>
            <Text weight="semibold">2 of 2 · Try one mistake</Text>
            <Text>
              Repeat the mistake that failed before, or try leaving a required field blank. Did you
              see a helpful warning and a way to try again?
            </Text>
            <Button size="sm" onPress={() => go('confirm')}>
              The warning helped
            </Button>
          </>
        )}
        {broken && (
          <>
            <RetestUpdate
              check={current.check}
              result={step}
              message={current.message}
              change={(message) => set(retry, { ...current, message })}
            />
            {draft?.locked && (
              <Text muted size="xs">
                After you send it yourself, return to Building. This clears the update, not the
                failed check.
              </Text>
            )}
            {(!draft || draft.locked) && (
              <Row wrap>
                {!draft && (
                  <Button size="sm" variant="outline" onPress={() => go('main')}>
                    Try again
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={draft ? undefined : 'outline'}
                  onPress={() => move('active')}
                >
                  Return to Building
                </Button>
              </Row>
            )}
          </>
        )}
        {step === 'confirm' && (
          <>
            <Text weight="semibold">You reported two passes</Text>
            <Text>1. You saw the expected result.</Text>
            <Text>2. A mistake showed a helpful warning.</Text>
            <Text>
              Confirm to mark this task verified and clear its temporary report. This won’t publish
              anything.
            </Text>
            <Button
              size="sm"
              onPress={() => {
                save({ main: 'pass', mistake: 'pass' })
                move('done')
              }}
            >
              Confirm both checks
            </Button>
            <Button size="sm" variant="outline" onPress={() => go('main')}>
              Try again
            </Button>
          </>
        )}
        {(step === 'main' || step === 'mistake') && (
          <Row wrap>
            <Button size="sm" variant="outline" onPress={() => problem('same')}>
              Same problem
            </Button>
            <Button size="sm" variant="outline" onPress={() => problem('different')}>
              Different problem
            </Button>
          </Row>
        )}
      </Box>
      <Text muted size="xs">
        {broken
          ? 'Recorded a failed check. Your task stays open.'
          : 'Your earlier result stays on the board until you confirm both checks or report a failure.'}
      </Text>
      <Button size="sm" variant="ghost" onPress={() => set(retry, null)}>
        Back to checklist
      </Button>
    </Stack>
  )
}
export function GuidedTest({ task, save, move }: Props) {
  const checks: Checks = task.checks ?? { main: 'pending', mistake: 'pending' }
  const failed = checks.main === 'fail' || checks.mistake === 'fail'
  const data = read(report).id === task.id ? read(report) : empty
  function change(key: keyof Checks, value: string) {
    if (
      value === 'pass' ||
      value === 'fail' ||
      value === 'pending' ||
      (key === 'mistake' && value === 'skip')
    ) {
      if (!data.earlier) {
        resetReport()
      }
      save({ ...checks, [key]: value })
    }
  }
  const hasNotes = fields.some(([key]) => data[key].trim()) || data.draft !== null
  const current = read(retry)
  if (current?.id === task.id && task.nextCheck?.trim() && failed) {
    return <Retest task={task} save={save} move={move} current={current} />
  }
  return (
    <Stack gap="sm">
      {failed && task.nextCheck?.trim() && (!hasNotes || data.earlier) && (
        <Button size="sm" onPress={() => set(retry, { id: task.id, step: 'main' })}>
          Guide my retest
        </Button>
      )}
      {!task.nextCheck?.trim() && (
        <Text tone="warning">Describe what success looks like above before verifying.</Text>
      )}
      <Select
        label="Your main check"
        options={options}
        value={checks.main}
        onChange={(v) => change('main', v)}
      />
      <Select
        label="One common mistake"
        options={[...options, { value: 'skip', label: 'Not applicable' }]}
        value={checks.mistake}
        onChange={(v) => change('mistake', v)}
      />
      <EarlierReport task={task} />
      {failed && (
        <Text tone="warning">Keep this feature open. After a fix, try both checks again.</Text>
      )}
      {failed && !data.earlier && (
        <Collapsible title="It didn’t work" description="Describe the problem">
          <Stack gap="sm">
            <Text>
              Use sample details only. Changing checks or tasks clears these notes. Nothing is sent.
            </Text>
            <ReportForm task={task} data={data} />
            <Button size="sm" variant="outline" onPress={() => resetReport(task.id)}>
              Clear report
            </Button>
          </Stack>
        </Collapsible>
      )}
      <Button
        size="sm"
        disabled={!task.nextCheck?.trim() || !passed(checks)}
        onPress={() => move('done')}
      >
        I tested it and it works
      </Button>
      {data.leaving ? (
        <Stack gap="xs">
          <Text>
            Keep this report while you fix the problem? It stays only in this task until you switch
            tasks, finish it or close the Guide.
          </Text>
          <Button
            size="sm"
            onPress={() => {
              set(report, { ...data, earlier: true, leaving: false, locked: false })
              move('active')
            }}
          >
            Keep my report
          </Button>
          <Button
            size="sm"
            variant="outline"
            onPress={() => {
              resetReport()
              move('active')
            }}
          >
            Discard and return to Building
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onPress={() => set(report, { ...data, leaving: false })}
          >
            Stay here
          </Button>
        </Stack>
      ) : (
        <Button
          size="sm"
          variant="outline"
          onPress={() =>
            hasNotes && !data.earlier ? set(report, { ...data, leaving: true }) : move('active')
          }
        >
          Return to Building
        </Button>
      )}
    </Stack>
  )
}
