import { atom, Button, Collapsible, read, Select, set, Stack, Text, Textarea } from 'orca'
import { passed, type SavedTask, type Checks } from './feature-records'

const empty = { id: 0, steps: '', expected: '', actual: '', draft: null as string | null }
const report = atom(empty)
export function resetReport(id?: number) {
  if (id === undefined || id === read(report).id) {
    set(report, empty)
  }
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
      resetReport()
      save({ ...checks, [key]: value })
    }
  }
  function prepare() {
    const draft = [
      `Feature: ${task.title}`,
      `Steps: ${data.steps.trim()}`,
      `Expected: ${data.expected.trim()}`,
      `Actual: ${data.actual.trim()}`,
      'Explain the likely cause and suggest the smallest fix and a way to retest. Wait for my approval before editing.'
    ].join('\n')
    set(report, { ...data, draft })
  }
  return (
    <Stack gap="sm">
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
      {failed && (
        <>
          <Text tone="warning">Keep this feature open. After a fix, try both checks again.</Text>
          <Collapsible title="It didn’t work" description="Prepare a bug report">
            <Stack gap="sm">
              <Text>
                Use sample details only. Leave out customer information, passwords and logs. Copy
                your report before changing checks or features. It won’t be saved or sent.
              </Text>
              {fields.map(([key, label, placeholder]) => (
                <Textarea
                  key={key}
                  label={label}
                  placeholder={placeholder}
                  rows={2}
                  maxLength={240}
                  value={data[key]}
                  onChange={(v) =>
                    set(report, { ...data, id: task.id, [key]: v.slice(0, 240), draft: null })
                  }
                />
              ))}
              <Button
                size="sm"
                disabled={fields.some(([key]) => !data[key].trim())}
                onPress={prepare}
              >
                Prepare bug report
              </Button>
              {data.draft !== null && (
                <Textarea
                  label="Bug report to copy"
                  rows={8}
                  maxLength={1200}
                  value={data.draft}
                  onChange={(v) => set(report, { ...data, draft: v.slice(0, 1200) })}
                />
              )}
              <Button size="sm" variant="outline" onPress={resetReport}>
                Clear report
              </Button>
            </Stack>
          </Collapsible>
        </>
      )}
      <Button
        size="sm"
        disabled={!task.nextCheck?.trim() || !passed(checks)}
        onPress={() => move('done')}
      >
        I tested it and it works
      </Button>
      <Button size="sm" variant="outline" onPress={() => move('active')}>
        Return to Building
      </Button>
    </Stack>
  )
}
