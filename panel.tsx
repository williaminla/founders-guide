import {
  atom,
  Badge,
  Box,
  Button,
  Collapsible,
  Heading,
  IconButton,
  read,
  RelativeTime,
  Row,
  Separator,
  set,
  Spinner,
  Stack,
  Text,
  type PanelContext
} from 'orca'
import { brief, needsInput, type Status } from './briefing'
import { observe, type Snapshot } from './orca-status'

const snapshot = atom<Snapshot>({ kind: 'loading' })
let refresh: () => void

export function setup(ctx: PanelContext) {
  refresh = observe(ctx, (value) => set(snapshot, value))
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

const labels: Record<Status, string> = {
  waiting: 'Needs input',
  blocked: 'Needs input',
  working: 'Working',
  done: 'Check results',
  unknown: 'Unverifiable'
}

function OpenAgent({ expanded }: { expanded: boolean }) {
  return (
    <Collapsible title="How do I open an agent?" defaultOpen={expanded}>
      <Stack gap="sm">
        <Text weight="semibold">1. Choose your project</Text>
        <Text>
          Select a workspace in Orca’s sidebar. For a new workspace, use the launcher. In an
          existing one, open a new terminal and use its agent menu.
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
        <Heading level={1}>{title}</Heading>
        <Text>{detail}</Text>
        <Button size="sm" variant="outline" icon="refresh" onPress={refresh}>
          Try again
        </Button>
        {view.kind === 'unselected' && <OpenAgent expanded />}
      </Stack>
    )
  }

  const guide = brief(view.agents)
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
      <Stack gap="sm">
        <Heading level={1}>{guide.title}</Heading>
        <Text size="md">{guide.next}</Text>
        <Text muted>{guide.limit}</Text>
      </Stack>
      {guide.question && (
        <Box background="muted" radius="md" padding="md" gap="xs">
          <Text weight="semibold" size="xs">
            What to ask your agent
          </Text>
          <Text>“{guide.question}”</Text>
        </Box>
      )}
      <OpenAgent expanded={guide.agents.length === 0} />
      {guide.agents.length > 0 && (
        <Stack gap="sm">
          <Separator />
          <Heading level={2}>Agent updates</Heading>
          {guide.agents.map((agent, index) => (
            <Row key={index} justify="between" align="center" gap="sm" wrap>
              <Stack gap="none">
                <Text weight="medium">{agent.name}</Text>
                <Text muted size="xs">
                  {agent.since ? (
                    <>
                      Changed <RelativeTime at={agent.since} />
                    </>
                  ) : (
                    'Time unknown'
                  )}
                </Text>
              </Stack>
              <Badge tone={needsInput(agent) ? 'warning' : 'neutral'}>{labels[agent.status]}</Badge>
            </Row>
          ))}
          {guide.agents.length === 50 && (
            <Text muted>Orca shows up to 50 updates. Others may be missing.</Text>
          )}
        </Stack>
      )}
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
            The Guide doesn’t read conversations, run commands or send anything to AI. Respond in
            the original conversation.
          </Text>
        </Collapsible>
      </Stack>
    </Stack>
  )
}
