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
import { ChatStart, DraftTransfer, ChatFind, sensitive } from './draft-transfer'
import { BuildMentor, MergeCheck, RetestHelp } from './build-mentor'
import { append, editDetails, items, update } from './task-board'
import { mentorFocus, shownCheck } from './mentor-focus'
import { BuildWithMe, chooseBuild } from './build-with-me'
import { failed, saving } from './workspace-save'
import { chatLabels, match, prompts, type Goal, type Answer } from './mentor-prompts'

const goal = atom('')
const answer = atom<Answer | null>(null)
const message = atom('')
const step = atom('')
const added = atom<boolean | null>(null)
const building = atom(false)
const ready = atom(false)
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
  set(shownCheck, 0)
  set(building, false)
  set(goal, '')
  resetAnswer()
}

function choose(id: Answer, text = read(goal).trim()) {
  set(shownCheck, 0)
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
        locked={read(ready)}
        lock={(v) => set(ready, v)}
        edit={(v) => set(message, v.slice(0, 1200))}
      />
      {!read(building) && kind !== 'mergeReview' && <KeepStep />}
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
      <Button
        size="sm"
        variant="ghost"
        onPress={() => (kind === 'mergeReview' ? choose('merge') : resetAnswer())}
      >
        {read(building) ? 'Discard draft and return to task' : 'Discard draft'}
      </Button>
    </Stack>
  )
}

export function AskGuide({
  workspace,
  reports,
  names,
  live
}: {
  workspace?: string
  reports: Report[]
  names: Record<number, string>
  live?: { checked: number; map: () => void; compare: () => void }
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
  const showMentor = live && ((!result && !value.trim()) || result === 'next')
  const labels = (text: string) => chatLabels(text, reports, names)
  const ask = (raw: string) => {
    const text = raw.trim().slice(0, 480)
    if (!text) {
      return
    }
    set(goal, text)
    const intent = match(text)
    if (
      live &&
      read(mentorFocus) &&
      intent === 'resume' &&
      /^(?:please )?(?:keep building|continue(?: building| where I left off)?|resume|pick up where (?:I|we) left off)[.!?]*$/i.test(
        text
      )
    ) {
      choose('next')
      return
    }
    const lookup = /^(where|find|which|locate)\b/i.test(text) && labels(text).length
    choose(lookup ? 'find' : intent === 'resume' ? continuing : intent, text)
  }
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
      {showMentor && (
        <BuildMentor
          status={status}
          expanded={result === 'next'}
          checked={live.checked}
          map={live.map}
          compare={live.compare}
          open={startTask}
          draft={(kind) => choose(kind, '')}
          example={(text) => {
            set(goal, text)
            choose('build', text)
          }}
        />
      )}
      <Heading level={2}>Ask Founder’s Guide</Heading>
      {drafting ? (
        <ChatDraft kind={result as Goal} />
      ) : (
        <>
          <Textarea
            key="ask-goal"
            label="What would you like to build next?"
            placeholder="Make it easier for people to sign up"
            value={value}
            rows={2}
            maxLength={480}
            onChange={(v) => {
              set(shownCheck, 0)
              set(goal, v.slice(0, 480))
              resetAnswer()
            }}
            onSubmit={ask}
          />
          {!showMentor && result !== 'retest' && (
            <Text muted size="xs">
              {result === 'merge'
                ? 'Based on your board only. I can’t see code or approvals.'
                : 'Draft here, then drag to your project chat. Only you can send it. Leave out private details.'}
            </Text>
          )}
          {result === 'merge' || result === 'retest' ? (
            <>
              {result === 'retest' ? (
                <RetestHelp connected={!!workspace} open={startTask} />
              ) : (
                <MergeCheck
                  connected={!!workspace}
                  draft={() => choose('mergeReview', '')}
                  open={startTask}
                />
              )}
              <Button variant="ghost" size="sm" onPress={clearAsk}>
                Clear
              </Button>
            </>
          ) : (
            !showMentor && (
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
            )
          )}
          {result === 'private' && (
            <Text tone="warning">
              Remove private details and file locations from your goal before making a draft.
            </Text>
          )}
          {result === 'find' && (
            <ChatFind matches={labels(value)} resume={() => choose(continuing, '')} />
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
          {showMentor && result === 'next' && (
            <Button variant="ghost" size="sm" onPress={clearAsk}>
              Clear
            </Button>
          )}
          {!result && !value.trim() && (
            <Row wrap>
              <Button size="sm" variant="outline" onPress={() => choose('find')}>
                Find my project chat
              </Button>
              <Button size="sm" variant="outline" onPress={() => choose('newChat')}>
                Start a new chat
              </Button>
            </Row>
          )}
        </>
      )}
    </Stack>
  )
}
