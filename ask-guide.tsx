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
import { BuildMentor } from './build-mentor'
import { append, items } from './task-board'
import { failed, saving } from './workspace-save'
import { match, prompts, type Goal, type Answer } from './mentor-prompts'

const goal = atom('')
const answer = atom<Answer | null>(null)
const message = atom('')
const step = atom('')
const added = atom<boolean | null>(null)
const sensitive =
  /\b(?:sk-|ghp_|github_pat_|bearer\s|[a-z]:[\\/]|(?:password|token|api[_ -]?key)\s*[:=])|(?:^|\s)(?:~?\/|\\\\)\S+/i
const outcome = atom<'reply' | 'unclear' | null>(null)

export function asking() {
  return !!read(goal).trim() || !!read(answer)
}

function resetAnswer() {
  set(answer, null)
  set(message, '')
  set(step, '')
  set(added, null)
  set(outcome, null)
}
export function clearAsk() {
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

function ChatStart() {
  return (
    <Stack gap="xs">
      <Text>
        Open your project. Under Settings → Chat UI, choose Chat instead of CLI for Codex or another
        supported assistant.
      </Text>
      <Text>
        Back in the project, open New Tab (+) and choose that assistant. Look for a message box. CLI
        means a text terminal. Changing the setting only affects new chats.
      </Text>
    </Stack>
  )
}

function KeepStep() {
  const title = read(step).trim()
  const duplicate = read(items).some((t) => t.title.toLowerCase() === title.toLowerCase())
  const blocked = read(items).length >= 10 || duplicate || sensitive.test(title)
  if (!saving()) {
    return (
      <Text muted>
        This draft is temporary. Copy it before leaving. To save steps, open a project with
        workspace saving on.
      </Text>
    )
  }
  if (read(added)) {
    return read(failed) ? (
      <Text tone="warning">I couldn’t confirm the save. Keep a copy before leaving.</Text>
    ) : (
      <Text tone="success">Added to Build Board → To build. Find it under Show full Guide.</Text>
    )
  }
  return (
    <Collapsible title="Save a next step">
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

function ChatDraft({ kind }: { kind: Goal }) {
  const result = read(outcome)
  return (
    <Stack gap="sm">
      <Heading level={2}>{prompts[kind].title}</Heading>
      <Text>
        Already in your project chat? Stay there. Edit this draft, then copy it into that chat.
        Nothing has been sent.
      </Text>
      <Textarea
        label="Message for your chat"
        rows={Math.min(12, Math.max(9, Math.ceil(read(message).length / 34) + 1))}
        value={read(message)}
        maxLength={1200}
        onChange={(v) => set(message, v.slice(0, 1200))}
      />
      {sensitive.test(read(message)) && (
        <Text tone="warning">Remove private details before copying.</Text>
      )}
      <Collapsible title="How do I copy this?">
        <Text>
          Click inside the message and select all its text. Copy it, then paste into the message box
          at the bottom of your project chat. Check the project and wording before sending.
        </Text>
      </Collapsible>
      <Collapsible title="I don’t have a chat yet">
        <ChatStart />
      </Collapsible>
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
      <KeepStep />
      <Button size="sm" variant="ghost" onPress={resetAnswer}>
        Discard draft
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
  return (
    <Stack gap="sm">
      <Heading level={1}>Ask Founder’s Guide</Heading>
      {drafting ? (
        <ChatDraft kind={result as Goal} />
      ) : (
        <>
          <Textarea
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
            I draft a message for your chat. I can’t send it or change your project. Leave out
            private details.
          </Text>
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
          {workspace && ((!result && !value.trim()) || result === 'next') && (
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
