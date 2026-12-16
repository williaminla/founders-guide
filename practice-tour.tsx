import { atom, Badge, Box, Button, Progress, read, Row, set, Stack, Text } from 'orca'

const page = atom(-1)
const hint = atom('')
export function moveTour(index = -1) {
  set(page, index)
  set(hint, '')
}
export function practicing() {
  return read(page) >= 0
}

const steps = [
  ['Find Bots on the left', 'Click + beside Bots to see what you can add.', '+'],
  ['Add one helper', 'New bot gives one helper a job.', 'New bot'],
  ['Make a Builder', 'Start from scratch lets you choose its job.', 'Start from scratch'],
  ['Check before you create', 'Check the name, project and what the bot can do.', 'Create'],
  ['Bring your helpers together', 'Click + beside Bots again to start a group.', '+'],
  ['Make a shared chat', 'New group puts your helpers in one chat.', 'New group'],
  ['Pick your team', 'Pick all three so each can help.', 'Create'],
  ['Open your group', 'Click the team name to see its chat.', 'My team'],
  ['Ask for a plan', 'Use @everyone so all three see your question.', 'Send']
]
const members = ['Designer', 'Builder', 'Reviewer']
const selected = atom<string[]>([])
function start() {
  set(selected, [])
  moveTour(0)
}
export function PracticeButton() {
  return (
    <Button icon="play" variant="outline" onPress={start}>
      Practice the clicks
    </Button>
  )
}
export function PracticeTour() {
  const i = read(page)
  const step = steps[i]
  const picked = read(selected)
  const next = (label: string, why: string) => {
    const target = label === step?.[2] && (i !== 6 || picked.length === 3)
    return (
      <Button
        variant={target ? 'solid' : 'outline'}
        tone={target ? 'accent' : 'neutral'}
        onPress={() => {
          if (target) {
            moveTour(i + 1)
          } else {
            set(hint, why)
          }
        }}
      >
        {target ? `→ ${label}` : label}
      </Button>
    )
  }
  return (
    <Stack gap="sm">
      <Row align="center" wrap>
        <Badge tone="accent">Practice</Badge>
        <Text>Nothing here changes Orca.</Text>
      </Row>
      {step ? (
        <>
          <Progress
            label={`Step ${i + 1} of ${steps.length}`}
            value={Math.round((100 * i) / steps.length)}
          />
          <Text weight="semibold" size="md">
            {step[0]}
          </Text>
          <Text>{step[1]}</Text>
          <Box border radius="md" background="muted" padding="md" gap="sm">
            {(i === 0 || i === 4 || i === 7) && (
              <>
                <Row justify="between" align="center">
                  <Text weight="semibold">Bots</Text>
                  {next('+', 'Your team is already here. Open My team.')}
                </Row>
                {i === 7 && next('My team', '')}
                {members
                  .filter((name) => i !== 0 || name !== 'Builder')
                  .map((name) => (
                    <Text key={name} muted>
                      {name}
                    </Text>
                  ))}
              </>
            )}
            {(i === 1 || i === 5) && (
              <Stack align="stretch" gap="xs">
                {next('New bot', 'You have a Builder. Choose New group to put everyone together.')}
                {next('New group', 'Make a Builder first. Choose New bot.')}
              </Stack>
            )}
            {i === 2 && <>{next('Start from scratch', '')}</>}
            {i === 3 && (
              <>
                <Text weight="medium">Name: Builder</Text>
                <Text>Job: Help me build a game.</Text>
                <Text>Agent: Codex · Project: My game</Text>
                <Text>Ask before changing anything.</Text>
                {next('Create', '')}
              </>
            )}
            {i === 6 && (
              <>
                <Text weight="medium">Name: My team</Text>
                {members.map((name) => {
                  const on = picked.includes(name)
                  const target = members.find((n) => !picked.includes(n)) === name
                  return (
                    <Button
                      key={name}
                      variant={target ? 'solid' : 'outline'}
                      tone={target ? 'accent' : 'neutral'}
                      onPress={() => {
                        set(selected, on ? picked.filter((n) => n !== name) : [...picked, name])
                        set(hint, '')
                      }}
                    >
                      {on ? `✓ ${name}` : target ? `→ ${name}` : name}
                    </Button>
                  )
                })}
                {next('Create', 'Pick all three names first. Look for the arrow.')}
              </>
            )}
            {i === 8 && (
              <>
                <Text weight="semibold">My team</Text>
                <Box background="card" radius="md" padding="sm">
                  <Text>
                    @everyone How can we make Start easier to find? Just a plan. Don’t change
                    anything.
                  </Text>
                </Box>
                <Row justify="end">{next('Send', '')}</Row>
              </>
            )}
          </Box>
          {i === 6 && (
            <Button
              variant="ghost"
              onPress={() =>
                set(hint, 'Create your practice group first. Pick all three names, then Create.')
              }
            >
              Ask for a plan
            </Button>
          )}
          {read(hint) && <Text tone="warning">{read(hint)}</Text>}
        </>
      ) : (
        <>
          <Text weight="semibold" tone="success">
            You did it! Here’s a pretend reply.
          </Text>
          <Box background="muted" padding="md" radius="md" gap="sm">
            <Text>Designer: Put Start under the game title.</Text>
            <Text>Builder: I can move just that button.</Text>
            <Text>Reviewer: Can a friend find it without help?</Text>
          </Box>
          <Text>
            In Orca, check Bots first. Reuse helpers you have. Check their permissions before you
            send a real message.
          </Text>
          <Button icon="refresh" variant="outline" onPress={start}>
            Practice again
          </Button>
        </>
      )}
      <Row justify="between" wrap>
        {i > 0 && (
          <Button variant="ghost" onPress={() => moveTour(i - 1)}>
            Back
          </Button>
        )}
        <Button variant="outline" onPress={() => moveTour()}>
          Back to my mission
        </Button>
      </Row>
    </Stack>
  )
}
