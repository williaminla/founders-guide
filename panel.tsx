import {
  atom,
  Box,
  Button,
  Collapsible,
  Heading,
  IconButton,
  read,
  RelativeTime,
  Row,
  Select,
  Separator,
  set,
  Spinner,
  Stack,
  Text,
  Textarea,
  type PanelContext
} from 'orca'
import { MissionControl } from './mission-control'
import { AskGuide, asking, clearAsk } from './ask-guide'
import { moveTour, practicing, PracticeButton, PracticeTour } from './practice-tour'
import { BuildMyTeam, resetTeam } from './build-my-team'
import { missionLabel, resumeMission } from './first-mission'
import { Adventure, resumeAdventure } from './adventure'
import { BuilderHelp, resetHelp } from './builder-help'
import { observe, type Snapshot } from './orca-status'
import { Coach, teachingStyle, resumeCoach } from './coach'
import { available } from './workspace-save'
import { Privacy } from './privacy'
import { DailyBriefing, items, TaskBoard, resetBoard } from './task-board'
import { matchTarget, shownCheck, syncFocus } from './mentor-focus'
import { BuildTogether, projectGoal, resetNotes } from './build-together'

const snapshot = atom<Snapshot>({ kind: 'loading' })
const full = atom(false)
const choice = atom('')
const draft = atom<string | null>(null)
const names = atom<Record<number, string>>({})
let refresh: (clear?: boolean) => void
function resume(clear = false) {
  clearAsk()
  moveTour()
  resetTeam()
  resumeMission(clear)
  resumeAdventure(clear)
  resetHelp()
  set(names, {})
  set(choice, '')
  set(draft, null)
  resetBoard(clear)
  resetNotes(clear)
  resumeCoach(clear)
}

export function setup(ctx: PanelContext) {
  refresh = observe(
    ctx,
    (value, changed, match) => {
      if (value.kind === 'ready' && !changed && read(available) === value.canSave) {
        const current = syncFocus(read(items), value.agents, read(names), match)
        set(items, current.tasks)
        set(names, current.names)
      } else if (value.kind !== 'loading' || changed) {
        set(available, value.kind === 'ready' && value.canSave)
        resume()
      }
      set(snapshot, value)
    },
    () => matchTarget(read(items))
  )
}

const unavailable = {
  unselected: ['Choose a workspace', 'Select a project or folder in Orca to see who needs you.'],
  disconnected: [
    'Status is unverifiable',
    'Check your workspace and connection, then try again. Work may still be running.'
  ],
  denied: [
    'Read access is missing',
    'Check workspace and agent read access for Founder’s Guide in Orca’s plugin settings.'
  ],
  unsupported: [
    'This version can’t show agent status',
    'Open the Guide in Orca Desktop 1.4.310 or later.'
  ]
}

const tasks = [
  {
    value: 'plan',
    label: 'Plan my week',
    model: 'Start with a fast model. Give it your available hours, not access to your calendar.',
    ask: 'I have [hours] this week. My priorities are [list]. Ask about deadlines, then suggest a realistic schedule with breaks. Tell me what to postpone.',
    check: 'Add up the hours. Does the plan leave room for interruptions?'
  },
  {
    value: 'repeat',
    label: 'Save time on a repetitive task',
    model: 'Start with a fast model and a made-up example. No account connections needed.',
    ask: 'Every week I [task, for example turning meeting notes into follow-ups]. Ask how I do it now. Show me a shorter routine and a reusable template using fictional data.',
    check: 'Try the template once by hand. Does it save time without dropping an important step?'
  },
  {
    value: 'feature',
    label: 'Turn an idea into a feature',
    model:
      'Use one coding agent. Try a reasoning model if the idea touches several parts of the product.',
    ask: 'I want [customer] to be able to [outcome]. Ask me one question at a time. Suggest the smallest useful version, what to leave out and a three-step customer test.',
    check: 'Can you describe who benefits and show the result in under a minute?'
  },
  {
    value: 'bug',
    label: 'Figure out why something broke',
    model: 'Use a reasoning model in the original conversation so you can refer to earlier work.',
    ask: 'When I [steps], I expected [result] but saw [problem]. Separate known facts from guesses. What is the simplest way to reproduce it? Suggest one small fix and a test.',
    check: 'Can you repeat the problem? After a fix, try the same steps and a nearby feature.'
  },
  {
    value: 'quality',
    label: 'Improve my code',
    model: 'Use a coding agent with a reasoning model. Start with one part of your product.',
    ask: 'Review [feature] using only the context already available. Find one change that would make it more reliable or easier to maintain. Explain the risk, evidence, smallest fix and how to test it. Say what you cannot verify.',
    check: 'Ask for a specific failure the change prevents. Skip a rewrite without a clear benefit.'
  },
  {
    value: 'approval',
    label: 'Understand a permission request',
    model:
      'Stay in the conversation that asked. If it cannot take questions, pause and ask for help.',
    ask: 'Explain the pending request in plain English. What would it change, who could see it, what might it cost and can I undo it? Give a lower-risk alternative. This is not approval.',
    check: 'Leave it unapproved if the scope, cost or consequences are unclear.'
  },
  {
    value: 'review',
    label: 'Check work before launch',
    model: 'Start in the original conversation. Use a reasoning model for trade-offs.',
    ask: 'For [change], separate what was tested from what is assumed. Give me a customer walkthrough, one failure case and a way to undo the change. What should block launch?',
    check: 'Try the walkthrough with test data. A confident answer is not proof that it works.'
  }
]

function TaskGuide() {
  const selected = read(choice)
  const task = tasks.find((item) => item.value === selected)
  const edited = read(draft)
  return (
    <Stack gap="sm">
      <Select
        key={selected || 'empty'}
        label="What do you want to do?"
        placeholder="Choose a goal"
        options={tasks.map(({ value, label }) => ({ value, label }))}
        value={selected || undefined}
        onChange={(value) => {
          set(choice, value)
          set(draft, null)
        }}
      />
      {task && (
        <Stack gap="sm">
          <Text>{task.model}</Text>
          <Text muted size="xs">
            Replace the brackets. Leave out passwords and personal or customer data.
          </Text>
          <Textarea
            key={selected}
            label="Message to copy"
            rows={8}
            maxLength={1200}
            value={
              edited ??
              `${task.ask} ${teachingStyle()} Advice only. Don’t run commands, change anything or contact anyone.`
            }
            onChange={(value) => set(draft, value.slice(0, 1200))}
          />
          <Text size="xs" muted>
            Copy and paste into your agent’s chat yourself. Changing goals or workspaces clears
            edits.
          </Text>
          <Box background="muted" radius="md" padding="sm" gap="xs">
            <Text weight="semibold">How to check the answer</Text>
            <Text>{task.check}</Text>
          </Box>
          <Button
            size="sm"
            variant="outline"
            onPress={() => {
              set(draft, null)
              set(choice, '')
            }}
          >
            Clear goal and draft
          </Button>
        </Stack>
      )}
      <Collapsible title="Which agent or model should I use?">
        <Text>
          An agent is the assistant you work with. The model is what it uses to think and write.
          Start with one assistant you already have access to.
        </Text>
        <Text>
          For a first draft, try the default model. For a tricky decision, try a reasoning model if
          available. Check your plan and usage limits before switching.
        </Text>
        <Text>
          For personal tasks, use a separate workspace without project data. A prompt is not a
          permission control.
        </Text>
      </Collapsible>
    </Stack>
  )
}

function FirstChat() {
  return (
    <Stack gap="sm">
      <Collapsible title="Try your first Codex chat">
        <Stack gap="sm">
          <Text>
            1. Under Settings → Chat UI, select Chat for Codex. In your project, choose New Tab (+)
            and pick Codex. Look for a message box.
          </Text>
          <Text>
            2. Review the agent’s permissions. To try a text-only task, send this yourself in Codex:
          </Text>
          <Box background="muted" padding="sm" radius="md">
            <Text>
              Give me three ways to test a signup form as a customer. Don’t use tools, read files or
              change anything.
            </Text>
          </Box>
          <Text>
            3. Look here for Codex. A quick reply may go straight to “Check results”. That means you
            should read the answer, not that the form passed.
          </Text>
          <Text muted size="xs">
            Still missing? Check the original chat before sending again. Not every chat reports
            status.
          </Text>
        </Stack>
      </Collapsible>
      <Button size="sm" variant="outline" icon="refresh" onPress={refresh}>
        Check for agents
      </Button>
    </Stack>
  )
}

function OpenAgent({ expanded }: { expanded: boolean }) {
  return (
    <Collapsible title="How do I open an agent?" defaultOpen={expanded}>
      <Stack gap="sm">
        <Text weight="semibold">1. Choose your project</Text>
        <Text>
          Select a workspace in Orca’s sidebar. For a new conversation, set Chat instead of CLI in
          Settings → Chat UI, then open New Tab (+) and use its agent menu.
        </Text>
        <Text weight="semibold">2. Pick one assistant</Text>
        <Text>
          Choose Codex, Claude Code, Gemini, Antigravity, Grok or another listed agent. Gemini and
          Antigravity are separate choices.
        </Text>
        <Text>
          Missing one? Check Settings → Agents and follow setup or sign-in prompts. A desktop app
          alone may not install the terminal version.
        </Text>
        <Text weight="semibold">3. Start a conversation</Text>
        <Text>
          Before launching, check Settings → Agents → Agent Permissions. Choose Manual for approval
          prompts. The Guide is read-only; agents can make changes.
        </Text>
        <Text>
          In the agent’s chat, try: “Explain this project in plain English. What should I check
          first? Don’t change anything.”
        </Text>
        <Text muted>Return here and refresh. Not every agent reports status.</Text>
        <Text weight="semibold">Want a Grok bot instead?</Text>
        <Text>
          For a reusable assistant, go to Bots → + → New bot → Start from scratch. Name it, select
          Change and choose Grok if offered. Review before selecting Create.
        </Text>
      </Stack>
    </Collapsible>
  )
}

export default function Panel() {
  const view = read(snapshot)
  if (view.kind === 'loading') {
    return <Spinner label="Checking the selected workspace" />
  }
  if (view.kind !== 'ready') {
    const [title, detail] = unavailable[view.kind]
    return (
      <Stack gap="sm">
        <AskGuide reports={[]} names={{}} />
        <Heading level={1}>{title}</Heading>
        <Text>{detail}</Text>
        <BuilderHelp view={view} />
        <Button size="sm" variant="outline" icon="refresh" onPress={refresh}>
          Try again
        </Button>
        {view.kind === 'unselected' && <TaskGuide />}
        {view.kind === 'unselected' && <Coach />}
        {view.kind === 'unselected' && <OpenAgent expanded={false} />}
      </Stack>
    )
  }

  if (practicing()) {
    return <PracticeTour />
  }
  const expanded = read(full)
  const live = { checked: view.checked, map: () => set(full, true), compare: () => refresh(false) }
  function toggleView() {
    set(shownCheck, 0)
    set(full, !expanded)
  }
  return (
    <Stack gap="md">
      <Row justify="between" align="center">
        <Text weight="medium" muted truncate>
          {view.workspace}
        </Text>
        <IconButton
          icon="refresh"
          label="Refresh status"
          size="sm"
          variant="ghost"
          onPress={refresh}
        />
      </Row>
      {!expanded && (
        <Stack gap="sm">
          <AskGuide
            workspace={view.workspace}
            reports={view.agents}
            names={read(names)}
            live={live}
          />
          {!asking() && (
            <Collapsible title="Optional: work with a team">
              <PracticeButton />
              <Collapsible title="My mission" description={missionLabel()}>
                <BuildMyTeam simple />
              </Collapsible>
            </Collapsible>
          )}
        </Stack>
      )}
      <Button variant="outline" size="sm" onPress={toggleView}>
        {expanded ? 'Back to simple view' : 'Show full Guide'}
      </Button>
      {expanded && (
        <>
          <MissionControl
            reports={view.agents}
            names={read(names)}
            goal={projectGoal()}
            checked={view.checked}
            rename={(slot, value) => {
              const live = read(snapshot)
              if (live.kind === 'ready' && live.agents.some((a) => a.slot === slot)) {
                set(names, { ...read(names), [slot]: value.slice(0, 60) })
              }
            }}
          />
          <Privacy resume={resume} />
          {!view.agents.length && !read(items).length && <BuildMyTeam />}
          {view.agents.length === 0 && <FirstChat />}
          <BuilderHelp view={view} />
          <TaskBoard agents={view.agents} />
          {(view.agents.length > 0 || read(items).length > 0) && <BuildMyTeam />}
          <Collapsible
            title="Daily briefing"
            description={`${read(items).filter((t) => t.stage === 'done').length} of ${read(items).length} tasks verified`}
          >
            <DailyBriefing agents={view.agents} />
          </Collapsible>
          <BuildTogether />
          <Adventure tasks={read(items)} />
          <Coach />
          <TaskGuide />
          <OpenAgent expanded={false} />
          <Separator />
          <Stack gap="xs">
            <Text size="xs" muted>
              Read-only · Checked <RelativeTime at={view.checked} />
            </Text>
            <Collapsible title="How do we know?">
              <Text>
                Orca reports the last known status of each agent. “Needs input” means waiting or
                blocked. “Check results” means Orca reports done, not that the work passed review.
              </Text>
              <Text>
                The Guide doesn’t read conversations, run commands or send anything to AI. Respond
                in the original conversation.
              </Text>
            </Collapsible>
          </Stack>
        </>
      )}
    </Stack>
  )
}
