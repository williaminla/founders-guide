import { type brief, failedCheck, focusTask, needsInput, prerequisite } from './briefing'
import { passed, type SavedTask } from './feature-records'

type Summary = ReturnType<typeof brief>
type Task = SavedTask & { id: number; slot?: number }

export function selectedTask(status: Summary, tasks: Task[], focus?: Task) {
  const first = status.agents[0]
  if (first && needsInput(first)) {
    return undefined
  }
  if (focus) {
    const visited = new Set<number>()
    let current = focus
    while (current.requires) {
      const prior = prerequisite(tasks, current)
      if (!prior || visited.has(prior.id)) {
        return undefined
      }
      if (prior.stage === 'done') {
        break
      }
      visited.add(current.id)
      current = prior
    }
    return current
  }
  const task = focusTask(tasks)
  if (task && failedCheck(task)) {
    return task
  }
  if (first?.status === 'unknown') {
    return undefined
  }
  return task
}
export function lesson(status: Summary, task: Task | undefined, tasks: Task[], focus?: Task) {
  const agent = status.agents[0]
  if (agent && needsInput(agent)) {
    return {
      short: 'Read the request in Activity Center before replying.',
      step: 'Open Activity Center and read the request before you reply.',
      why: 'A question and a request to change something can look alike.',
      tryIt: 'Can you name what would change and who would notice?',
      check:
        'If not, ask “What would happen if I said yes? Could we undo it?” Hold off until you know.'
    }
  }
  if (focus && !task) {
    return {
      board: true,
      step: `“${focus.title}” has a missing step or a loop.`,
      next: 'Open Product Map and check what needs to happen first.',
      short: 'Check the links in Product Map.',
      why: 'The steps don’t lead back to a starting point.',
      tryIt: 'Trace each link back to the step before it.',
      check: 'Look for a missing task or a link that takes you back to the same task.'
    }
  }
  if (task && failedCheck(task)) {
    const main = task.checks?.main === 'fail'
    return {
      board: true,
      short: 'Repeat the failed check after a fix.',
      step: `“${task.title}” failed ${main ? 'the main check' : 'the mistake check'}.`,
      next:
        task.stage === 'review'
          ? 'Check for an updated preview, then repeat the failed step.'
          : 'Check the original chat for a fix before trying again.',
      why: 'A failed check matters more than starting another feature.',
      tryIt: 'Try the same example with pretend details. What changed?',
      check: 'Keep the task open until both checks pass. A chat saying “done” is not a test.',
      test: true
    }
  }
  if (agent?.status === 'unknown' && !focus) {
    return {
      short: 'Check the original chat before retrying.',
      step: status.next,
      why: 'A missing update can mean a lost connection.',
      tryIt: 'Compare the last message in the original chat with your request.',
      check: 'If the result is unclear, ask for an update instead of starting a second copy.'
    }
  }
  if (task?.stage === 'stuck') {
    return {
      board: true,
      step: `“${task.title}” needs a decision.`,
      short: 'Pick a small, reversible option.',
      next: 'Compare two choices. Pick the one you can undo most easily.',
      why: 'A small experiment can settle a big choice.',
      tryIt: 'Name two options. Which could you try with one person and undo tomorrow?',
      check: 'If neither is easy to undo, sketch both and ask someone which they understand.'
    }
  }
  if (task?.stage === 'review' || (!task && agent?.status === 'done')) {
    const review = task?.stage === 'review' ? task : undefined
    if (focus && review) {
      const step = `Ready to test: “${review.title}”`
      if (!review.nextCheck?.trim()) {
        return {
          board: true,
          step,
          short: 'Write down what should happen first.',
          next: 'Under “How will I test this?”, name one action and the result you expect.',
          why: 'It’s easier to spot a problem when you know what to look for.',
          tryIt: 'For example: “When I reopen a saved draft, my last edit should still be there.”',
          check: 'Could someone else follow your steps and tell whether it worked?'
        }
      }
      if (review.checks && passed(review.checks)) {
        return {
          board: true,
          step: `Review your results for “${review.title}”`,
          short: 'Confirm only if you tested this version.',
          next: 'If you tested this version and it worked, choose “I tested it and it works”.',
          why: 'Recording results doesn’t mark this task verified. You decide when it’s ready.',
          tryIt:
            review.checks.mistake === 'skip'
              ? 'You marked the mistake check “Not applicable”. Does that still fit?'
              : 'You recorded both checks as passing. Were they for the latest preview?',
          check: 'If the preview changed, repeat the checks before confirming.'
        }
      }
      if (review.checks?.main === 'pass') {
        return {
          board: true,
          step,
          short: 'Try one common mistake.',
          next: 'You marked the main check as working. Now try one common mistake.',
          why: 'People need a way to recover when they miss a step.',
          tryIt: 'In the preview, try leaving a required field blank. Can you tell what to fix?',
          check: 'Record what happened under “One common mistake”.'
        }
      }
    }
    return {
      board: !!review,
      step: review
        ? `Ready to test: “${review.title}”`
        : 'Open the last reply. If there’s a preview, try the change before calling it done.',
      short: review
        ? 'Try the preview with sample data.'
        : 'Check the last reply for a result to try.',
      next: review ? 'Use sample data. Try the main step, then one mistake.' : undefined,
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
      board: true,
      step: 'Your tasks depend on other steps.',
      short: 'Check the links in Product Map.',
      next: 'Check Product Map for a missing step or a loop.',
      why: 'Every open task depends on something else.',
      tryIt: 'Follow the links back to the first task you can try.',
      check: 'If you end up where you started, check which link is unnecessary.'
    }
  }
  const linked =
    focus &&
    task?.slot &&
    tasks.every((t) => t.id === task.id || t.slot !== task.slot || t.stage === 'done')
      ? status.agents.find((a) => a.slot === task.slot)
      : undefined
  if (task && linked?.status === 'done') {
    return {
      board: true,
      step: `The chat you linked to “${task.title}” reports done.`,
      short: 'Check the result before verifying.',
      next: 'Check the last reply for a preview of this task. If there is one, try it yourself.',
      why: 'A chat can finish without solving the problem.',
      tryIt: 'Use sample data and compare what happened with what you expected.',
      check: 'If there’s no preview, ask the same chat how to test the change.'
    }
  }
  const working = focus
    ? linked?.status === 'working'
    : task?.stage === 'active' &&
      task.slot &&
      tasks.filter((t) => t.slot === task.slot && t.stage !== 'done').length === 1 &&
      status.agents.some((a) => a.slot === task.slot && a.status === 'working')
  if (task && working) {
    if (focus && task.nextCheck?.trim()) {
      return {
        board: true,
        step: `The chat you linked to “${task.title}” is working.`,
        short: 'Pick sample data for your saved check.',
        next: 'While you wait, pick a sample to try with your saved check.',
        why: 'Using the same example makes it easier to compare results after a change.',
        tryIt: 'Choose a made-up example that looks like something a customer would enter.',
        check: 'What should you see when you try it in the preview?'
      }
    }
    return {
      board: true,
      step: `The chat you linked to “${task.title}” is working.`,
      short: 'Prepare a test while you wait.',
      next: 'Write down what should happen when you try it. Leave the chat running.',
      why: 'Planning the test now helps you spot a missing step later.',
      tryIt: 'Imagine a first-time visitor. What would they click?',
      check: 'Write down the exact result they should see.'
    }
  }
  if (task?.stage === 'active') {
    return {
      board: true,
      step: `In progress: “${task.title}”`,
      short: 'Check the original chat for a preview.',
      next: 'Check what already works. If you have a preview, try it now.',
      why: 'Starting the same work twice can leave you with two different fixes.',
      tryIt: 'Ask the original chat what you can try without making more changes.',
      check: 'Can you describe the exact result a customer should see?'
    }
  }
  return {
    board: !!task,
    short:
      task || agent
        ? 'Define one check for success.'
        : tasks.length
          ? 'Try the whole product.'
          : 'Type a goal below.',
    step: task
      ? `Up next: “${task.title}”`
      : agent
        ? status.next
        : tasks.length
          ? 'Try the whole journey once, as a new customer would.'
          : 'Type one thing you want someone to do. For example, “Let people save a draft.”',
    next: task ? 'Write down one thing you should see when it works.' : undefined,
    why: 'A result you can see is easier to build and test than a vague wish.',
    tryIt: 'Finish this sentence: “When I ___, I should see ___.”',
    check:
      task || agent
        ? 'Could someone test that without asking you? If not, name the exact result they should see.'
        : 'For example: “When I reopen my draft, I should see my last edit.”'
  }
}
