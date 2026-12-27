import { atom, Button, Collapsible, read, Select, set, Stack, Text, Textarea } from 'orca'
import { keep, saving } from './workspace-save'
import { modes, probe, setupRequest } from './project-coaching'

const level = atom('simple')
const team = atom('one')
const step = atom(0)
const mode = atom('simple')
const showRequest = atom(false)
const confirmed = atom(false)
type Learning = { level: string; team: string; step: number; mentor?: string; checkedMode?: string }
const learning = atom<Learning | null>('learning', null, { persist: 'workspace' })
export function resumeCoach(clear = false) {
  if (clear) {
    keep(learning, null)
  }
  const last = saving() ? read(learning) : null
  const choice = modes.find((m) => m.value === last?.mentor)
  set(mode, choice?.value ?? 'simple')
  set(showRequest, false)
  set(confirmed, !!choice && last?.checkedMode === choice.value)
  set(level, last && styles.some((s) => s.value === last.level) ? last.level : 'simple')
  set(team, last?.team === 'two' ? 'two' : 'one')
  set(
    step,
    last && Number.isInteger(last.step) && last.step >= 0 && last.step < lessons.length
      ? last.step
      : 0
  )
}
function remember() {
  keep(learning, {
    level: read(level),
    team: read(team),
    step: read(step),
    mentor: read(mode),
    ...(read(confirmed) ? { checkedMode: read(mode) } : {})
  })
}
export function mentorStyle() {
  return read(mode)
}

export function MentorStyle() {
  const choice = modes.find((item) => item.value === read(mode)) ?? modes[0]
  const off = choice.value === 'off'
  const checked = read(confirmed)
  const request = saving() && read(showRequest) ? setupRequest(choice.value) : null
  return (
    <Collapsible
      title="Coaching mode"
      description={choice.label}
      onChange={() => set(showRequest, false)}
    >
      <Stack gap="sm">
        <Select
          label="Coaching style"
          value={choice.value}
          options={modes.map(({ value, label }) => ({ value, label }))}
          onChange={(value) => {
            if (value !== read(mode) && modes.some((m) => m.value === value)) {
              set(mode, value)
              set(showRequest, false)
              set(confirmed, false)
              remember()
            }
          }}
        />
        <Text>{off ? choice.example : `Example: “${choice.example}”`}</Text>
        {!saving() ? (
          <Text muted>
            Temporary sidebar choice. Return to autosave in this workspace to set up Codex.
          </Text>
        ) : (
          <>
            <Text weight="medium">
              {checked
                ? `You confirmed in a new chat: ${choice.label}`
                : 'Sidebar choice only · Codex not checked'}
            </Text>
            {!checked && (
              <Text>
                {off
                  ? 'To stop coaching in new Codex chats too, remove the Guide’s instruction from this project.'
                  : 'Set up once for new Codex chats in this project folder. Changing this menu alone won’t update chats.'}
              </Text>
            )}
            <Button
              size="sm"
              variant="outline"
              onPress={() => set(showRequest, !read(showRequest))}
            >
              {request ? 'Hide request' : off ? 'Review removal request' : 'Review Codex setup'}
            </Button>
            {request && (
              <>
                <Text>
                  1. Open Codex in this project. This asks for a preview of a change to AGENTS.md,
                  the project instructions. Only approve it if you want that edit.
                </Text>
                <Text>
                  2. Select all the text below and drag it into the empty chat box. Review before
                  sending. Never use a terminal.
                </Text>
                <Textarea key={choice.value} label="One-time request" rows={7} value={request} />
                <Text>
                  3. Check the proposed change. If you approve it and Codex applies it, ask in a new
                  chat here:
                </Text>
                <Text weight="medium">{probe}</Text>
                <Text>
                  Only confirm if it answers “{off ? 'none' : choice.label}”. I can’t read the
                  reply.
                </Text>
                <Button
                  size="sm"
                  variant="outline"
                  onPress={() => {
                    set(confirmed, true)
                    set(showRequest, false)
                    remember()
                  }}
                >
                  I checked a new chat
                </Button>
                <Collapsible title="It didn’t match">
                  <Text>
                    Check the folder, then start a new chat, not a resumed one. Ask Codex whether
                    other project instructions take priority. Don’t replace them.
                  </Text>
                </Collapsible>
              </>
            )}
            {checked && (
              <Button
                size="sm"
                variant="ghost"
                onPress={() => {
                  set(confirmed, false)
                  remember()
                }}
              >
                Forget my confirmation
              </Button>
            )}
          </>
        )}
      </Stack>
    </Collapsible>
  )
}
const styles = [
  { value: 'simple', label: 'Explain like I’m 8' },
  { value: 'builder', label: 'Builder' },
  { value: 'advanced', label: 'Advanced' }
]
export function teachingStyle() {
  const style = modes.find((s) => s.value === read(mode))?.rule ?? ''
  return read(team) === 'two'
    ? `${style} End with a short, nonprivate summary and a question for a second reviewer.`
    : `${style} Keep the plan in this chat. List what is done, what is next and what needs my decision.`
}

const lessons = [
  [
    'Pick a workspace',
    'Think of it as your workbench. Pick your project in the sidebar. Check the name above before you ask for help.',
    'A workspace is where your agent works. A branch is a separate line of changes.',
    'Confirm workspace, branch and scope before delegating.'
  ],
  [
    'Ask for a plan',
    'Open one helper. Ask: “How could we make signup easier? Tell me the smallest first step without changing anything.”',
    'Give your agent one customer outcome. Ask for a plan and a test before approving edits.',
    'Define scope, acceptance criteria and rollback before implementation.'
  ],
  [
    'Give each chat one job',
    'Give the first chat a name like “Signup form”. If you open another, give it a different job like “Test ideas”. Only one helper should change the form.',
    'One chat owns edits. Use another for independent questions, not overlapping changes. Name each chat in Name your chats when available.',
    'Keep one writer per area. Use isolated workspaces for independent edits and review the diff before combining changes.'
  ],
  [
    'Check the result',
    'Try signing up with pretend details. Did you get a confirmation? Try again with the email missing. Tell your helper what happened.',
    'Test the happy path and one error case. Compare the before-and-after changes, called a diff.',
    'Verify the diff, regression coverage and failure paths. A completed agent run is not a passing test.'
  ]
]

export function Coach() {
  const second = read(team) === 'two'
  const current = read(step)
  const lesson = lessons[current]
  return (
    <Collapsible title="Walk me through Orca">
      <Stack gap="sm">
        <Select
          label="How should I explain it?"
          options={styles.map(({ value, label }) => ({ value, label }))}
          value={read(level)}
          onChange={(v) => {
            set(level, v)
            remember()
          }}
        />
        <Select
          label="My setup"
          value={read(team)}
          options={[
            { value: 'one', label: 'One model' },
            { value: 'two', label: 'Two models' }
          ]}
          onChange={(v) => {
            set(team, v)
            remember()
          }}
        />
        <Text>
          {second
            ? 'Let the first model plan and build. Give the second only the goal and a nonprivate summary. Ask it what could go wrong, without making edits.'
            : 'One model is enough. Use one conversation to plan, build and check, one job at a time. More chats can share your usage limit.'}
        </Text>
        <Select
          label="Practice: build a signup form"
          value={String(current)}
          options={lessons.map(([label], i) => ({ value: String(i), label: `${i + 1}. ${label}` }))}
          onChange={(v) => {
            set(step, Number(v))
            remember()
          }}
        />
        <Text>{lesson[1 + styles.findIndex((s) => s.value === read(level))]}</Text>
        <Button
          size="sm"
          variant="outline"
          onPress={() => {
            set(step, (current + 1) % lessons.length)
            remember()
          }}
        >
          {current === lessons.length - 1 ? 'Start again' : 'Next step'}
        </Button>
        <Text muted size="xs">
          This style is for practice. New goal messages follow Coaching mode in Live Mentor. No
          model is switched or contacted.
        </Text>
        <Collapsible title="What do these words mean?">
          <Text>
            Model: the part that thinks and writes. Agent: a helper that uses a model and may use
            tools. Chat: one conversation with a helper.
          </Text>
          <Text>
            Commit: a saved milestone in your code. Diff: what changed. Merge: combine changes.
            Deploy: put a version somewhere people can use it.
          </Text>
        </Collapsible>
      </Stack>
    </Collapsible>
  )
}
