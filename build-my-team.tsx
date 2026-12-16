import { atom, Box, Button, Collapsible, read, Select, set, Stack, Text } from 'orca'
import { FirstMission, missionLabel } from './first-mission'

const roles = [
  {
    value: 'design',
    label: 'Turn an idea into a plan',
    name: 'Product Designer',
    why: 'Start with the person using it. Decide what they should be able to do before building.',
    job: 'Ask who this is for. Suggest one small change, one thing to leave out and a test I can watch. Explain in plain English. Do not edit anything.',
    ask: 'Help me choose the smallest useful version of [idea]. Ask one question at a time.'
  },
  {
    value: 'build',
    label: 'Build or improve a feature',
    name: 'Builder',
    why: 'Use this when you can describe the result you want and how to check it.',
    job: 'Propose a small change and wait for my approval before editing. Stay within the approved task. Show me how to try it with sample data. Never publish.',
    ask: 'Plan [one change]. Success looks like [visible result]. Explain what would change and wait for my approval.'
  },
  {
    value: 'review',
    label: 'Check whether something works',
    name: 'Quality Reviewer',
    why: 'Get a fresh set of checks before marking work verified.',
    job: 'Review without making changes. Separate evidence from assumptions. Check ease of use, accessibility, privacy and what might have stopped working.',
    ask: 'For [feature], suggest one normal test and one common mistake. Tell me what I should see and what remains unverified.'
  }
]
const providers = ['Codex', 'Claude Code', 'Gemini', 'Grok', 'Other'].map((label) => ({
  value: label,
  label
}))
const goal = atom('')
const provider = atom('')
export function resetTeam() {
  set(goal, '')
  set(provider, '')
}
export function BuildMyTeam({ simple = false }: { simple?: boolean }) {
  if (simple) {
    return <FirstMission roles={roles} />
  }
  const role = roles.find((r) => r.value === read(goal))
  const agent = providers.find((a) => a.value === read(provider))
  const name = agent?.value === 'Other' ? 'your available agent' : agent?.label
  return (
    <Collapsible title="Build My Team" description={missionLabel()}>
      <Stack gap="sm">
        <FirstMission roles={roles} />
        <Collapsible title="Just help me choose one role">
          <Stack gap="sm">
            <Text>
              One subscription is enough. This guide only suggests a setup. It doesn’t create bots,
              send messages or save these quick choices.
            </Text>
            <Select
              label="What do you need help with first?"
              placeholder="Choose a goal"
              value={role?.value}
              options={roles.map(({ label, value }) => ({ label, value }))}
              onChange={(v) => set(goal, v)}
            />
            {role && (
              <>
                <Box background="muted" padding="sm" radius="md" gap="xs">
                  <Text weight="semibold">Start with a {role.name}</Text>
                  <Text>{role.why}</Text>
                </Box>
                <Select
                  label="Which agent can you use?"
                  placeholder="Choose an available agent"
                  value={agent?.value}
                  options={providers}
                  onChange={(v) => set(provider, v)}
                />
                {agent && (
                  <Stack key={role.value} gap="sm">
                    <Text weight="semibold" tone="success">
                      Your prompt is ready. No bot was created.
                    </Text>
                    <Text>
                      Open a chat with {name} in your project. Check permissions first. Replace the
                      brackets, leave out private details and send this yourself:
                    </Text>
                    <Box background="muted" padding="sm" radius="md">
                      <Text>{role.ask}</Text>
                    </Box>
                    <Text weight="medium">What to do with the answer</Text>
                    <Text>
                      Open Build Board → Plan a first version, or use Build with me for an existing
                      feature. Write down one test you can try yourself.
                    </Text>
                    <Collapsible title="Optional: create a reusable bot">
                      <Stack gap="sm">
                        <Text>
                          Optional: in Orca’s sidebar choose Bots → + → New bot. Start from scratch
                          if asked. Name it {role.name}. Use this for its identity:
                        </Text>
                        <Box background="muted" padding="sm" radius="md">
                          <Text>{role.job}</Text>
                        </Box>
                        <Text>
                          Select {name} if offered. Link only the intended project. Review the host
                          and permissions before creating or using the bot. Written instructions
                          don’t limit its access.
                        </Text>
                        <Text weight="medium">When to add a second role</Text>
                        <Text>
                          {role.value === 'design'
                            ? 'Once you agree on the plan, choose Builder.'
                            : role.value === 'build'
                              ? 'When you have a preview, choose Quality Reviewer.'
                              : 'Take a failed test back to the Builder.'}{' '}
                          You can use another chat with the same agent. Each run uses your plan.
                        </Text>
                      </Stack>
                    </Collapsible>
                  </Stack>
                )}
                <Button size="sm" variant="ghost" onPress={resetTeam}>
                  Start team setup over
                </Button>
              </>
            )}
          </Stack>
        </Collapsible>
      </Stack>
    </Collapsible>
  )
}
