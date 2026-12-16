import { Badge, Box, Collapsible, Heading, Input, read, RelativeTime, Row, Stack, Text } from 'orca'
import { brief, dailyBrief, focusTask, needsInput, type Report, type Status } from './briefing'
import { coordination, items } from './task-board'

const labels: Record<Status, string> = {
  waiting: 'Needs input',
  blocked: 'Needs input',
  working: 'Working',
  done: 'Check results',
  unknown: 'Unverifiable'
}

type Props = {
  reports: Report[]
  names: Record<number, string>
  rename: (slot: number, value: string) => void
  goal: string
  checked: number
}

function DecisionGuide({ question }: { question: string }) {
  return (
    <Collapsible title="Help me decide">
      <Stack gap="sm">
        <Text weight="medium">What do you see in the original chat?</Text>
        <Collapsible title="A choice between options">
          <Text>Start with what matters to your customer. For example:</Text>
          <Text>
            “I want customers to try the app before signing up. Which option fits that goal? Explain
            the tradeoffs before changing anything.”
          </Text>
        </Collapsible>
        <Collapsible title="A request for permission">
          <Text tone="warning">If the effect is unclear, leave the request unapproved.</Text>
          <Text>1. Does the request match the task you gave the agent?</Text>
          <Text>
            2. Could it affect real customers, share private data, delete work or spend money?
          </Text>
          <Text>3. Is it asking once or for ongoing access? How would you undo the change?</Text>
          <Text>
            “Show me a preview using sample data. Explain what would change and how to undo it.
            Don’t take action yet. This is not approval.”
          </Text>
        </Collapsible>
        <Collapsible title="An error or unclear message">
          <Text>
            Check what already happened before retrying. A second attempt could repeat a payment or
            send a second email.
          </Text>
          <Text>“What succeeded, what failed and what is still unknown? Don’t retry yet.”</Text>
        </Collapsible>
        <Collapsible title="I’m not sure what it needs">
          <Text>“{question}”</Text>
        </Collapsible>
        <Text muted size="xs">
          The Guide can’t see the request. Only respond in the original chat. Nothing here sends a
          reply or grants access.
        </Text>
      </Stack>
    </Collapsible>
  )
}

function ReviewGuide() {
  return (
    <Collapsible title="How do I check the result?">
      <Stack gap="sm">
        <Text weight="medium">What did you get back?</Text>
        <Collapsible title="Advice or a plan">
          <Text>
            Check one suggestion. Does it say what to do and what you should see? For the signup
            exercise, “test the email” is vague. “Enter an invalid email and check for a helpful
            warning” is something you can try.
          </Text>
        </Collapsible>
        <Collapsible title="A change to my app">
          <Text>
            Use a preview with test data. Try one normal action and one mistake. For signup, a valid
            address should work and an invalid one should show a warning. If you only have the live
            app, ask for a safe way to test first.
          </Text>
        </Collapsible>
        <Collapsible title="Something went wrong or I’m unsure">
          <Text>Keep the task open. You can ask in the original chat:</Text>
          <Text>
            “I expected [result], but saw [what happened]. Explain the difference and suggest one
            safe check. Don’t change anything yet.”
          </Text>
        </Collapsible>
        <Text muted size="xs">
          Only choose “I verified it” in Edit features after you check the result yourself.
        </Text>
      </Stack>
    </Collapsible>
  )
}

export function MissionControl({ reports, names, rename, goal, checked }: Props) {
  const tasks = read(items)
  const guide = brief(reports)
  const { agents } = guide
  const day = dailyBrief(tasks, agents)
  const overlap = coordination(tasks)
  const first = agents[0]
  const waiting = agents.filter(needsInput).length
  const reviewing = agents.filter((a) => a.status === 'done').length
  const working = agents.filter((a) => a.status === 'working').length
  const unknown = agents.length - waiting - reviewing - working
  const counts = [
    waiting && `${waiting} waiting`,
    reviewing && `${reviewing} to review`,
    working && `${working} working`,
    unknown && `${unknown} unknown`
  ]
    .filter(Boolean)
    .join(' · ')
  const decisions = tasks.filter((t) => t.stage === 'stuck')
  const reviews = tasks.filter((t) => t.stage === 'review')
  const next =
    overlap && !waiting && !unknown && !decisions.length
      ? 'Open Build Together and choose one person to make the first change.'
      : day.next
  const linked = (a: Report) =>
    tasks.filter((t) => a.slot && t.slot === a.slot && t.stage !== 'done').map((t) => t.title)
  const focus =
    first?.slot && (needsInput(first) || first.status === 'done') && next === guide.next
      ? first.slot
      : undefined
  const resume = next !== guide.next && next === day.next ? focusTask(tasks) : undefined

  function chat(agent: Report, index: number) {
    const slot = agent.slot
    const titles = linked(agent)
    const label = slot && names[slot]?.trim()
    return (
      <Stack key={slot ?? `unknown-${index}`} gap="xs">
        <Row justify="between" align="center" gap="sm" wrap>
          <Row gap="xs" align="center">
            <Text weight="medium">{agent.name}</Text>
            {slot && (
              <Text size="xs" muted>
                Chat {slot}
              </Text>
            )}
          </Row>
          <Badge tone={needsInput(agent) ? 'warning' : 'neutral'}>{labels[agent.status]}</Badge>
        </Row>
        {label && <Text>Your task: {label}</Text>}
        {titles.length > 0 && <Text>Linked: {titles.join('; ')}</Text>}
        {!label && !titles.length && (
          <Text muted size="xs">
            Task unknown. Check the original chat.
          </Text>
        )}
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
    )
  }

  return (
    <Stack gap="sm">
      <Row justify="between" align="center" wrap>
        <Heading level={1}>Mission Control</Heading>
        <Text muted size="xs">
          Checked <RelativeTime at={checked} />
        </Text>
      </Row>
      {goal && <Text>Goal: {goal}</Text>}
      <Box background="muted" radius="md" padding="md" gap="xs">
        <Text weight="semibold">What to do next{focus ? ` · Chat ${focus}` : ''}</Text>
        <Text size="md">
          {resume?.stage === 'stuck' && resume.decision?.trim()
            ? `For “${resume.title}”, review your decision in Edit features → Pick up later. Move it to Building when ready.`
            : next}
        </Text>
        {resume?.decision?.trim() && <Text>Your decision: {resume.decision}</Text>}
        {resume?.nextCheck?.trim() && <Text>Your next check: {resume.nextCheck}</Text>}
        {focus && names[focus] && <Text muted>Chat label: {names[focus]}</Text>}
        {waiting > 0 && guide.question ? (
          <DecisionGuide key={first.slot ?? first.name} question={guide.question} />
        ) : (
          guide.question &&
          next === guide.next && (
            <Collapsible title="What to ask your agent">
              <Text>“{guide.question}”</Text>
            </Collapsible>
          )
        )}
      </Box>
      {(decisions.length > 0 || reviews.length > 0 || overlap) && (
        <Stack gap="xs">
          {decisions.length > 0 && (
            <Text tone="warning">Decide: {decisions.map((t) => t.title).join('; ')}</Text>
          )}
          {reviews.length > 0 && <Text>Test: {reviews.map((t) => t.title).join('; ')}</Text>}
          {overlap && <Text tone="warning">Possible overlap: {overlap}</Text>}
        </Stack>
      )}
      <Heading level={2}>{guide.title}</Heading>
      {counts && <Text weight="medium">{counts}</Text>}
      <Text muted size="xs">
        {guide.limit}
      </Text>
      {(reviewing > 0 || reviews.length > 0) && <ReviewGuide />}
      {agents.length === 50 && (
        <Text muted>Orca shows up to 50 updates. Others may be missing.</Text>
      )}
      {agents.slice(0, 3).map(chat)}
      {agents.length > 3 && (
        <Collapsible
          title={`Show ${agents.length - 3} more ${agents.length === 4 ? 'chat' : 'chats'}`}
        >
          <Stack gap="sm">{agents.slice(3).map((a, i) => chat(a, i + 3))}</Stack>
        </Collapsible>
      )}
      {agents.some((a) => a.slot) && (
        <Collapsible title="Name your chats">
          <Text muted size="xs">
            Numbers belong to the Guide, not Orca tabs. Match by time and status. Your labels and
            links are temporary. Leave out private details.
          </Text>
          {agents.map(({ name, slot }) =>
            slot ? (
              <Input
                key={slot}
                label={`Task for ${name} chat ${slot}`}
                placeholder="e.g. Fix checkout"
                maxLength={60}
                value={names[slot] ?? ''}
                onChange={(value) => rename(slot, value)}
              />
            ) : null
          )}
        </Collapsible>
      )}
      {agents.length > 0 && (
        <Text size="xs" muted>
          Orca reports status. Task names and links come from you, not chat contents.
        </Text>
      )}
    </Stack>
  )
}
