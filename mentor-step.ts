import { type brief, failedCheck, focusTask, needsInput } from './briefing'
import type { SavedTask } from './feature-records'

type Summary = ReturnType<typeof brief>
type Task = SavedTask & { id: number; slot?: number }

export function selectedTask(status: Summary, tasks: Task[]) {
  const first = status.agents[0]
  if (first && needsInput(first)) {
    return undefined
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
export function lesson(status: Summary, task: Task | undefined, tasks: Task[]) {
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
  if (agent?.status === 'unknown') {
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
  if (
    task?.stage === 'active' &&
    task.slot &&
    tasks.filter((t) => t.slot === task.slot && t.stage !== 'done').length === 1 &&
    status.agents.some((a) => a.slot === task.slot && a.status === 'working')
  ) {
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
