import {
  Box,
  Button,
  Collapsible,
  Heading,
  read,
  RelativeTime,
  Row,
  Select,
  set,
  Stack,
  Text
} from 'orca'
import { brief, needsInput } from './briefing'
import { lesson, selectedTask } from './mentor-step'
import { MentorStyle, mentorStyle } from './coach'
import { items } from './task-board'
import { mentorFocus, focusOn, shownCheck, confirmed, ChatMatch } from './mentor-focus'

type Summary = ReturnType<typeof brief>

export function RetestHelp({
  connected,
  open
}: {
  connected: boolean
  open: (id: number) => void
}) {
  if (!connected) {
    return <Text>Open your project in Orca so I can show you which checks failed.</Text>
  }
  const failures = read(items).filter(
    (t) =>
      (t.stage === 'review' || t.stage === 'active') &&
      (t.checks?.main === 'fail' || t.checks?.mistake === 'fail')
  )
  return (
    <Box background="muted" radius="md" padding="sm" gap="sm">
      <Heading level={2}>Check the fix yourself</Heading>
      <Text>
        I can’t see your preview. Repeat the steps that failed using sample data, then try one
        mistake.
      </Text>
      {failures.length ? (
        <>
          <Text>Which task are you checking?</Text>
          {failures.map((t) => (
            <Button key={t.id} size="sm" variant="outline" onPress={() => open(t.id)}>
              {t.title}
            </Button>
          ))}
          <Text muted size="xs">
            Open the updated preview, fill in your expected result and choose Guide my retest.
          </Text>
        </>
      ) : (
        <Text>
          No failed check in Building or Ready to test. Compare what you see with what you expected
          before marking a task verified.
        </Text>
      )}
    </Box>
  )
}

export function MergeCheck({
  connected,
  draft,
  open
}: {
  connected: boolean
  draft: () => void
  open: (id: number) => void
}) {
  const tasks = connected ? read(items).filter((t) => t.stage !== 'idea') : []
  const failed = tasks.find((t) => t.checks?.main === 'fail' || t.checks?.mistake === 'fail')
  const pending = tasks.find((t) => t.stage === 'review')
  const tested = tasks.filter(
    (t) =>
      t.stage === 'done' &&
      t.nextCheck?.trim() &&
      t.checks?.main === 'pass' &&
      t.checks.mistake === 'pass'
  ).length
  const step = failed ?? pending
  return (
    <Box background="muted" radius="md" padding="sm" gap="sm">
      <Heading level={2}>
        {failed ? 'A check failed on your board' : 'Merge readiness is unknown'}
      </Heading>
      <Text>
        {!connected
          ? 'I can’t check your board here.'
          : failed
            ? `If “${failed.title}” is part of this change, fix it and test again first.`
            : pending
              ? `“${pending.title}” is still in review. If included, confirm the result first.`
              : tasks.length
                ? `You recorded both tests passing for ${tested} of ${tasks.length} board tasks, excluding ideas.`
                : 'No tests to show on this board.'}
      </Text>
      {step && (
        <Button size="sm" variant="outline" onPress={() => open(step.id)}>
          Open this task
        </Button>
      )}
      <Text>
        I can’t see which tasks are in the change. Check that the latest version passed its required
        tests, has the approvals it needs and has no conflicts.
      </Text>
      <Button size="sm" onPress={draft}>
        Draft a review request
      </Button>
      <Collapsible title="What does merge mean?">
        <Text>
          A merge combines changes into another version of your project, often called main. Some
          projects publish as soon as you merge. Check yours first.
        </Text>
      </Collapsible>
    </Box>
  )
}

const states = {
  working: 'working',
  done: 'done',
  waiting: 'waiting',
  blocked: 'blocked',
  unknown: 'unverifiable'
}

export function BuildMentor({
  status,
  expanded,
  checked,
  open,
  draft,
  map,
  compare,
  example
}: {
  status: Summary
  expanded: boolean
  checked: number
  open: (id: number) => void
  draft: (kind: 'waiting' | 'review' | 'resume') => void
  map: () => void
  compare: () => void
  example: (goal: string) => void
}) {
  const link = read(confirmed)
  const tasks = read(items).map((t) =>
    link && link.id === t.id && !t.slot ? { ...t, slot: link.slot } : t
  )
  const choices = tasks.filter((t) => t.stage !== 'done')
  const focus = choices.find((t) => t.id === read(mentorFocus))
  const task = selectedTask(status, tasks, focus)
  const needsReply = status.agents.some(needsInput)
  const linkedAgent =
    task?.slot && choices.filter((t) => t.slot === task.slot).length <= 1
      ? status.agents.find((a) => a.slot === task.slot)
      : undefined
  const scoped = focus && !needsReply ? brief(linkedAgent ? [linkedAgent] : []) : status
  const tip = lesson(scoped, task, tasks, focus)
  const style = mentorStyle()
  const agent = scoped.agents[0]
  const waiting = agent && needsInput(agent)
  const sameProvider = agent && status.agents.filter((a) => a.name === agent.name).length > 1
  const linked = agent?.slot && choices.filter((t) => t.slot === agent.slot)
  const linkedTitle = linked && linked.length === 1 ? linked[0].title : null
  const empty = !agent && !tasks.length
  const source = tip.board || (!agent && !empty) ? 'Build Board' : 'Orca'
  const blocked = tip.board && !task
  const goal = 'When I reopen my draft, I should see my last edit.'
  function primary() {
    if (task) {
      const label =
        task.stage === 'review'
          ? 'Test this step'
          : task.stage === 'stuck'
            ? 'Work through this decision'
            : 'Continue building'
      return { label, act: () => open(task.id) }
    }
    if (blocked) {
      return { label: 'Show my board', act: map }
    }
    if (waiting) {
      return { label: 'Help me reply', act: () => draft('waiting') }
    }
    if (empty) {
      return { label: 'Try a sample goal', act: () => example(goal) }
    }
    if (!agent || agent.status === 'done') {
      return { label: 'Help me test it', act: () => draft('review') }
    }
    return { label: 'Continue where I left off', act: () => draft('resume') }
  }
  const { label, act } = primary()
  const headline = tip.board
    ? tip.step
    : !agent
      ? empty
        ? 'What would you like to make?'
        : 'Your board shows every task as verified'
      : agent.status === 'unknown'
        ? 'Status is unverifiable'
        : agent.status === 'done'
          ? `${agent.name} reports done`
          : status.title
  const steps = (
    <Stack gap="sm">
      {!tip.board && status.agents.length > 0 && (
        <Text muted size="xs">
          {scoped.limit}
        </Text>
      )}
      {style !== 'teach' && <Text>{tip.why}</Text>}
      <Text weight="medium">{tip.tryIt}</Text>
      {!focus && tip.hasCheck && (
        <Text>Your saved check is on the Build Board under Pick up later.</Text>
      )}
      <Text>{tip.check}</Text>
      {empty && (
        <Button size="sm" variant="outline" onPress={() => example(goal)}>
          Try this example
        </Button>
      )}
      {tip.test && (
        <>
          <Collapsible title="I saw what I expected">
            <Text>
              Now try one mistake, like an empty field. Look for a helpful warning. This walkthrough
              doesn’t mark anything verified.
            </Text>
          </Collapsible>
          <Collapsible title="Something went wrong">
            <Text>
              Tell the original chat: “I tried ___. I expected ___. Instead I saw ___.” Leave out
              private details.
            </Text>
          </Collapsible>
        </>
      )}
      <Collapsible title="Teach me in my chat">
        <Text>Use the App Rail to return to your project. Ask in the original chat yourself:</Text>
        <Text>
          {scoped.question ?? 'What is the smallest result I can check here?'} Show one example from
          this work and explain why. Don’t make changes.
        </Text>
      </Collapsible>
    </Stack>
  )
  return (
    <Stack gap="sm">
      <Row align="center" justify="between" wrap>
        <Heading level={1}>Live Mentor</Heading>
        <Text size="xs" muted>
          Checked <RelativeTime at={checked} />
        </Text>
      </Row>
      <MentorStyle />
      {choices.length > 0 && (
        <Select
          label="Coach me on"
          value={String(focus?.id ?? 0)}
          options={[
            { label: 'Suggest for me', value: '0' },
            ...choices.map((t) => ({ label: t.title, value: String(t.id) }))
          ]}
          onChange={(v) => focusOn(Number(v))}
        />
      )}
      <Box background="muted" radius="md" padding="sm" gap="sm">
        <Text size="xs" muted>
          {source}
          {agent && (tip.board || agent.previous || status.agents.length > 1)
            ? ` · ${agent.name}: ${agent.previous ? `${states[agent.previous]} → ` : ''}${states[agent.status]}`
            : ''}
          {!agent && !focus ? ' · No agent updates yet' : ''}
        </Text>
        {task && focus && task.id !== focus.id && (
          <Text>{`Before “${focus.title}”, finish this step:`}</Text>
        )}
        <Heading level={2}>{headline}</Heading>
        {waiting && linkedTitle && <Text>{`You linked this chat to “${linkedTitle}”.`}</Text>}
        {sameProvider && !linkedTitle && !tip.board && (
          <Text>More than one {agent.name} chat. Match the status in Orca first.</Text>
        )}
        <Text>{style === 'brief' || style === 'off' ? tip.short : (tip.next ?? tip.step)}</Text>
        {focus && task?.nextCheck?.trim() && (
          <>
            {read(shownCheck) === task.id && <Text>{task.nextCheck}</Text>}
            <Button
              size="sm"
              variant="ghost"
              onPress={() => set(shownCheck, read(shownCheck) === task.id ? 0 : task.id)}
            >
              {read(shownCheck) === task.id ? 'Hide my check' : 'Show my check'}
            </Button>
          </>
        )}
        {style === 'teach' && <Text>{tip.why}</Text>}
        {style === 'simple' && agent?.status === 'done' && !tip.board && (
          <Text>“Done” means the chat finished, not that the change works.</Text>
        )}
        <Button variant="solid" icon="next" onPress={act}>
          {label}
        </Button>
        {focus && label === 'Continue building' && (
          <Text muted size="xs">
            Shows your next step here. This won’t send a message or start work in chat.
          </Text>
        )}
      </Box>
      {focus && <ChatMatch focus={focus} status={status} compare={compare} />}
      <Collapsible title="Why this step?">
        <Stack gap="sm">
          {style !== 'teach' && <Text>{tip.why}</Text>}
          {agent ? (
            <Text>
              Orca last reported {agent.name} as {states[agent.status]}.
              {agent.since ? (
                <>
                  {' '}
                  Status changed <RelativeTime at={agent.since} />.
                </>
              ) : (
                ' Time unknown.'
              )}
            </Text>
          ) : (
            <Text>
              {focus
                ? 'No single chat linked to this step. I’m using your board.'
                : 'No status to check. Work may still be running.'}
            </Text>
          )}
          {task && (!focus || agent) && (
            <Text>
              {task.slot && task.slot === agent?.slot
                ? 'You linked this task to this chat. The link doesn’t verify the result.'
                : 'The task comes from your board. I can’t tell which chat worked on it.'}
            </Text>
          )}
          <Text size="xs" muted>
            Updates while open. I can’t see your screen, chats or code. Nothing is sent to AI.
          </Text>
        </Stack>
      </Collapsible>
      {expanded ? steps : <Collapsible title="Walk me through it">{steps}</Collapsible>}
    </Stack>
  )
}
