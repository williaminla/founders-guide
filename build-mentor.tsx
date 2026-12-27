import { Box, Button, Collapsible, Heading, read, Stack, Text, type OrcaNode } from 'orca'
import { type brief, focusTask, needsInput } from './briefing'
import { items } from './task-board'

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

function lesson(status: Summary) {
  const agent = status.agents[0]
  const tasks = read(items)
  const task = focusTask(tasks)
  if (agent && needsInput(agent)) {
    return {
      step: 'Check Activity Center or the original chat before you reply.',
      why: 'A question and a request to change something can look alike.',
      tryIt: 'Can you name what would change and who would notice?',
      check:
        'If not, ask “What would happen if I said yes? Could we undo it?” Hold off until you know.'
    }
  }
  if (agent?.status === 'unknown') {
    return {
      step: status.next,
      why: 'A missing update can mean a lost connection.',
      tryIt: 'Compare the last message in the original chat with your request.',
      check: 'If the result is unclear, ask for an update instead of starting a second copy.'
    }
  }
  if (task?.stage === 'stuck') {
    return {
      board: true,
      step: `What choice is holding up “${task.title}”?`,
      why: 'A small experiment can settle a big choice.',
      tryIt: 'Name two options. Which could you try with one person and undo tomorrow?',
      check: 'If neither is easy to undo, sketch both and ask someone which they understand.'
    }
  }
  if (task?.stage === 'review' || agent?.status === 'done') {
    const review = task?.stage === 'review' ? task : undefined
    return {
      board: !!review,
      step: review
        ? `Ready to test: “${review.title}”`
        : 'Open the last reply. If there’s a preview, try the change before calling it done.',
      why: 'A finished change can still leave a customer stuck.',
      tryIt: 'In a preview with pretend data, try one action. Say what you expect to see first.',
      hasCheck: !!review?.nextCheck?.trim(),
      check:
        'Compare the result with your prediction. Did the whole task work, or just the first click?',
      test: true
    }
  }
  if (!task && tasks.some((t) => t.stage !== 'done')) {
    return {
      step: 'Open Show full Guide → Product Map.',
      why: 'Every open task depends on something else.',
      tryIt: 'Follow the links back to the first task you can try.',
      check: 'If you end up where you started, check which link is unnecessary.'
    }
  }
  return {
    board: !!task,
    step: task
      ? `Up next: “${task.title}”. What should you see when it works?`
      : agent
        ? status.next
        : 'Think of one thing you want someone to do. I’ll help you turn it into a small test.',
    why: 'A result you can see is easier to build and test than a vague wish.',
    tryIt: 'Finish this sentence: “When I ___, I should see ___.”',
    check:
      task || agent
        ? 'Could someone test that without asking you? If not, name the exact result they should see.'
        : 'For example: “When I reopen my draft, I should see my last edit.”'
  }
}

export function BuildMentor({
  status,
  expanded,
  action,
  example
}: {
  status: Summary
  expanded: boolean
  action?: OrcaNode
  example?: (goal: string) => void
}) {
  const tip = lesson(status)
  const steps = (
    <Stack gap="sm">
      {!tip.board && status.agents.length > 0 && (
        <Text muted size="xs">
          {status.limit}
        </Text>
      )}
      <Text>{tip.why}</Text>
      <Text weight="medium">{tip.tryIt}</Text>
      {tip.hasCheck && <Text>Your saved check is on the Build Board under Pick up later.</Text>}
      <Text>{tip.check}</Text>
      {example && !tip.board && !status.agents.length && !read(items).length && (
        <Button
          size="sm"
          variant="outline"
          onPress={() => example('When I reopen my draft, I should see my last edit.')}
        >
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
          {status.question ?? 'What is the smallest result I can check here?'} Show one example from
          this work and explain why. Don’t make changes.
        </Text>
      </Collapsible>
    </Stack>
  )
  return (
    <Box background="muted" radius="md" padding="sm" gap="xs">
      <Heading level={2}>
        {tip.board ? 'From your board' : status.agents.length ? status.title : 'Start small'}
      </Heading>
      <Text>{tip.step}</Text>
      {action}
      {expanded ? steps : <Collapsible title="Walk me through it">{steps}</Collapsible>}
    </Box>
  )
}
