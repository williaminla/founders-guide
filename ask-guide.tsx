import {
  atom,
  Box,
  Button,
  Collapsible,
  Heading,
  Input,
  read,
  Row,
  set,
  Stack,
  Text,
  Textarea
} from 'orca'
import { brief, focusTask, needsInput, type Report } from './briefing'
import { ChatStart, DraftTransfer } from './draft-transfer'
import { BuildMentor } from './build-mentor'
import { append, editDetails, items, update } from './task-board'
import { BuildWithMe, chooseBuild } from './build-with-me'
import { failed, saving } from './workspace-save'
import { match, prompts, type Goal, type Answer } from './mentor-prompts'

const goal = atom('')
const answer = atom<Answer | null>(null)
const message = atom('')
const step = atom('')
const added = atom<boolean | null>(null)
const building = atom(false)
const ready = atom(false)
const sensitive =
  /\b(?:sk-|ghp_|github_pat_|bearer\s|[a-z]:[\\/]|(?:password|token|api[_ -]?key)\s*[:=])|(?:^|\s)(?:~?\/|\\\\)\S+/i
const outcome = atom<'reply' | 'unclear' | null>(null)

export function asking() {
  return read(building) || !!read(goal).trim() || !!read(answer)
}

function resetAnswer() {
  set(ready, false)
  set(answer, null)
  set(message, '')
  set(step, '')
  set(added, null)
  set(outcome, null)
}
export function clearAsk() {
  set(building, false)
  set(goal, '')
  resetAnswer()
}

function choose(id: Answer, text = read(goal).trim()) {
  resetAnswer()
  if (Object.hasOwn(prompts, id)) {
    if (sensitive.test(text)) {
      set(answer, 'private')
      return
    }
    const intro = text ? `My goal: ${text}\n\n` : ''
    set(
      message,
      `${intro}${prompts[id as Goal].request} Explain in plain English. Wait for my approval before changing anything.`
    )
  }
  set(answer, id)
}

function KeepStep() {
  const title = read(step).trim()
  const suggested = read(goal).trim()
  const duplicate = read(items).some((t) => t.title.toLowerCase() === title.toLowerCase())
  const blocked = read(items).length >= 10 || duplicate || sensitive.test(title)
  if (!saving()) {
    return (
      <Text muted>
        This draft is temporary. To save steps, open a project with workspace saving on.
      </Text>
    )
  }
  if (read(added)) {
    const savedTask = read(items).find((t) => t.title === title)
    return read(failed) ? (
      <Text tone="warning">I couldn’t confirm the save. Keep a copy before leaving.</Text>
    ) : (
      <Stack gap="xs">
        <Text tone="success">Added to Build Board → To build.</Text>
        {savedTask && (
          <Button variant="outline" size="sm" onPress={() => startTask(savedTask.id)}>
            Discard draft and start task
          </Button>
        )}
      </Stack>
    )
  }
  return (
    <Collapsible title="Save a next step">
      {!title && !!suggested && suggested.length <= 60 && !sensitive.test(suggested) && (
        <Button size="sm" variant="outline" onPress={() => set(step, suggested)}>
          Use my goal as the title
        </Button>
      )}
      <Input
        label="Only this step will be saved in this workspace"
        placeholder="Test signup on a phone"
        maxLength={60}
        value={read(step)}
        onChange={(v) => {
          set(step, v.slice(0, 60))
          set(added, null)
        }}
      />
      {blocked && (
        <Text muted>
          {duplicate
            ? 'Already on your Build Board.'
            : sensitive.test(title)
              ? 'Remove private details first.'
              : 'Your board has ten items. Make room in the full Guide first.'}
        </Text>
      )}
      <Button
        size="sm"
        disabled={!title || blocked}
        onPress={() => {
          if (title && !blocked && saving()) {
            set(added, append([{ title, stage: 'next' }], false))
          }
        }}
      >
        Add to Build Board
      </Button>
      {read(added) === false && (
        <Text tone="warning">Couldn’t add this step. Check the board in Show full Guide.</Text>
      )}
    </Collapsible>
  )
}

function startTask(id: number) {
  clearAsk()
  chooseBuild(id)
  set(building, true)
}

function ChatDraft({ kind }: { kind: Goal }) {
  const result = read(outcome)
  return (
    <Stack gap="sm">
      <Heading level={2}>{prompts[kind].title}</Heading>
      <DraftTransfer
        text={read(message)}
        unsafe={sensitive.test(read(message))}
        locked={read(ready)}
        lock={(v) => set(ready, v)}
        edit={(v) => set(message, v.slice(0, 1200))}
      />
      {!read(building) && <KeepStep />}
      <Text weight="medium">After you get a reply</Text>
      <Row wrap>
        <Button size="sm" variant="outline" onPress={() => set(outcome, 'reply')}>
          What should I check?
        </Button>
        <Button size="sm" variant="outline" onPress={() => set(outcome, 'unclear')}>
          I’m still stuck
        </Button>
      </Row>
      {result && (
        <Box background="muted" padding="sm" radius="md">
          <Text>
            {result === 'reply'
              ? prompts[kind].check
              : 'Ask in the same chat: “Pause here. Show me just the first click, what I should see and how to undo it.”'}
          </Text>
        </Box>
      )}
      <Button size="sm" variant="ghost" onPress={resetAnswer}>
        {read(building) ? 'Discard draft and return to task' : 'Discard draft'}
      </Button>
    </Stack>
  )
}

export function AskGuide({
  workspace,
  reports,
  names
}: {
  workspace?: string
  reports: Report[]
  names: Record<number, string>
}) {
  const status = brief(reports)
  const first = status.agents[0]
  const waiting = first && needsInput(first)
  const task = focusTask(read(items))
  const continuing = waiting
    ? 'waiting'
    : first?.status === 'unknown'
      ? 'resume'
      : task?.stage === 'stuck'
        ? 'plan'
        : task?.stage === 'review' || first?.status === 'done'
          ? 'review'
          : 'resume'
  const value = read(goal)
  const result = read(answer)
  const drafting = result && Object.hasOwn(prompts, result)
  const showTask = !!task && !value.trim() && !result && !waiting && first?.status !== 'unknown'
  const words = (s: string) =>
    ` ${s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()} `
  const labeled = (question: string) =>
    reports.flatMap(({ slot, name }) => {
      const label = slot && names[slot]?.trim()
      return label && words(label).trim().length >= 3 && words(question).includes(words(label))
        ? [{ slot, name, label }]
        : []
    })
  const matches = result === 'find' ? labeled(value) : []
  const ask = (raw: string) => {
    const text = raw.trim().slice(0, 480)
    if (!text) {
      return
    }
    set(goal, text)
    const intent = match(text)
    const lookup = /^(where|find|which|locate)\b/i.test(text) && labeled(text).length
    choose(lookup ? 'find' : intent === 'resume' ? continuing : intent, text)
  }
  const pick = (id: Answer, label: string) => (
    <Button size="sm" variant="outline" onPress={() => choose(id)}>
      {label}
    </Button>
  )
  if (read(building) && !drafting) {
    return (
      <Stack gap="sm">
        <Heading level={1}>Build with me</Heading>
        <Text muted size="xs">
          {saving()
            ? 'Your board saves here as you go.'
            : 'Temporary board. Leaving clears your changes.'}{' '}
          Nothing goes to chat automatically.
        </Text>
        {read(failed) && (
          <Text tone="warning">I couldn’t confirm the save. Keep a copy before leaving.</Text>
        )}
        {result === 'private' && (
          <Text tone="warning">Remove private details from the title in Edit features first.</Text>
        )}
        <BuildWithMe
          tasks={read(items)}
          update={update}
          edit={editDetails}
          draft={(kind, title) => choose(kind, title)}
        />
        <Button variant="ghost" size="sm" onPress={clearAsk}>
          Back to Ask
        </Button>
      </Stack>
    )
  }
  return (
    <Stack gap="sm">
      <Heading level={1}>Ask Founder’s Guide</Heading>
      {drafting ? (
        <ChatDraft kind={result as Goal} />
      ) : (
        <>
          {showTask && (
            <BuildMentor
              status={status}
              expanded={false}
              action={
                <Button icon="next" onPress={() => startTask(task.id)}>
                  {task.stage === 'review'
                    ? 'Test this step'
                    : task.stage === 'stuck'
                      ? 'Work through this decision'
                      : 'Continue building'}
                </Button>
              }
            />
          )}
          <Textarea
            key="ask-goal"
            label="What would you like to build next?"
            placeholder="Make it easier for people to sign up"
            value={value}
            rows={3}
            maxLength={480}
            onChange={(v) => {
              set(goal, v.slice(0, 480))
              resetAnswer()
            }}
            onSubmit={ask}
          />
          <Text muted size="xs">
            Draft here, then drag to your project chat. Only you can send it. Leave out private
            details.
          </Text>
          {!showTask && (
            <Row wrap align="center">
              <Button
                variant="solid"
                icon="next"
                onPress={() => (value.trim() ? ask(value) : choose(continuing))}
              >
                {value.trim()
                  ? 'Help me with this'
                  : waiting
                    ? 'Help me reply'
                    : continuing === 'review'
                      ? 'Help me test it'
                      : 'Continue where I left off'}
              </Button>
              {!!(value || result) && (
                <Button variant="ghost" size="sm" onPress={clearAsk}>
                  Clear
                </Button>
              )}
            </Row>
          )}
          {result === 'private' && (
            <Text tone="warning">
              Remove private details and file locations from your goal before making a draft.
            </Text>
          )}
          {result === 'find' && (
            <Stack gap="sm">
              <Heading level={2}>Return to your project chat</Heading>
              {matches.length ? (
                <>
                  <Text>Matches your chat labels</Text>
                  {matches.slice(0, 5).map((a) => (
                    <Text key={a.slot}>
                      {a.name} · Chat {a.slot} · {a.label}
                    </Text>
                  ))}
                  <Text>
                    Compare your labels with the open tabs. These numbers aren’t Orca tab numbers.
                  </Text>
                </>
              ) : (
                <>
                  <Text>
                    If you see the earlier messages, you’re already there. Otherwise, open your
                    project and check its chat tabs or Agent Session History.
                  </Text>
                  <Text muted>
                    I can’t search or open chats. For the example team, look under Bots → Founder’s
                    Guide Team. Your group may have another name.
                  </Text>
                </>
              )}
              <Button size="sm" variant="outline" onPress={() => choose(continuing, '')}>
                Help me pick up the work
              </Button>
            </Stack>
          )}
          {result === 'terms' && (
            <Text>
              An agent is an AI helper, like Codex, that can work on your project. A bot is a helper
              you set up to reuse. One ordinary chat is enough to start.
            </Text>
          )}
          {result === 'newChat' && <ChatStart />}
          {result === 'where' && (
            <Text>
              {workspace
                ? `Orca calls this workspace “${workspace}”. Check the project name in the sidebar.`
                : 'Choose your project in the sidebar first.'}
            </Text>
          )}
          {result === 'next' && !workspace && (
            <Text>
              I can’t check the current work. Open your project or use the last chat to ask what’s
              left.
            </Text>
          )}
          {workspace && !showTask && ((!result && !value.trim()) || result === 'next') && (
            <BuildMentor
              status={status}
              expanded={result === 'next'}
              example={(text) => {
                set(goal, text)
                choose('build', text)
              }}
            />
          )}
          {!result && !value.trim() && (
            <Row wrap>
              {pick('find', 'Find my project chat')}
              {pick('newChat', 'Start a new chat')}
            </Row>
          )}
        </>
      )}
    </Stack>
  )
}
