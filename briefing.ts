export type Status = 'waiting' | 'blocked' | 'working' | 'done' | 'unknown'

export type Report = {
  slot?: number
  name: string
  status: Status
  since: number | null
  previous?: Status
}

const priority = { blocked: 0, waiting: 0, unknown: 1, done: 2, working: 3 }

export type ChecklistEntry = {
  title: string
  stage: string
  verifiedDay?: string
  featureId?: number
  requires?: number
  section?: string
  live?: boolean
  checks?: { main: string; mistake: string }
}

export function prerequisite<T extends ChecklistEntry>(tasks: readonly T[], task: T) {
  return task.requires ? tasks.find((t) => t.featureId === task.requires) : undefined
}

export function canLink(
  tasks: readonly ChecklistEntry[],
  task: ChecklistEntry,
  target: ChecklistEntry
) {
  const seen = new Set([task.featureId])
  let current: ChecklistEntry | undefined = target
  while (current) {
    if (!current.featureId || seen.has(current.featureId)) {
      return false
    }
    seen.add(current.featureId)
    current = prerequisite(tasks, current)
  }
  return true
}

export function sharedAreas(tasks: readonly { owner?: string; area?: string }[]): string[] {
  const areas = new Map<string, { label: string; owners: Set<string> }>()
  for (const { owner, area } of tasks) {
    const label = area?.trim()
    if (!label || (owner !== 'me' && owner !== 'partner')) {
      continue
    }
    const key = label.toLowerCase()
    const entry = areas.get(key) ?? { label, owners: new Set<string>() }
    entry.owners.add(owner)
    areas.set(key, entry)
  }
  return [...areas.values()].filter((entry) => entry.owners.size === 2).map((entry) => entry.label)
}

export function dayKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')
}

export function failedCheck(task: ChecklistEntry) {
  return (
    (task.stage === 'review' || task.stage === 'active') &&
    (task.checks?.main === 'fail' || task.checks?.mistake === 'fail')
  )
}

export function focusTask<T extends ChecklistEntry>(tasks: readonly T[]) {
  const ready = (task: T) => !task.requires || prerequisite(tasks, task)?.stage === 'done'
  const failure = tasks.find((task) => failedCheck(task) && ready(task))
  if (failure) {
    return failure
  }
  return ['stuck', 'review', 'active', 'next', 'idea']
    .map((stage) => tasks.find((t) => t.stage === stage && ready(t)))
    .find(Boolean)
}

export function dailyBrief(
  tasks: readonly (ChecklistEntry & { slot?: number })[],
  agents: readonly Report[],
  now = new Date()
) {
  const today = dayKey(now)
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  const names = (rows: readonly ChecklistEntry[]) => rows.map((t) => t.title).join('; ')
  const done = tasks.filter((t) => t.stage === 'done')
  const verified = done.filter((t) => t.verifiedDay === today)
  const prior = done.filter((t) => t.verifiedDay === yesterday)
  const other = done.filter((t) => t.verifiedDay !== today && t.verifiedDay !== yesterday)
  const stuck = tasks.filter((t) => t.stage === 'stuck')
  const open = tasks.filter((t) => t.stage !== 'done' && t.stage !== 'stuck')
  const guide = brief(agents)
  const waiting = guide.agents.filter(needsInput)
  const focus = focusTask(tasks)
  const blockers = []
  if (waiting.length) {
    blockers.push(`${guide.title}. Check the original chat for the reason.`)
  }
  if (stuck.length) {
    blockers.push(`Decision needed: ${names(stuck)}.`)
  }
  let next = guide.next
  if (!waiting.length && focus && failedCheck(focus)) {
    next = `Check for a fix to “${focus.title}”, then repeat the failed step in the updated preview.`
  } else if (!waiting.length && guide.agents[0]?.status !== 'unknown') {
    if (!focus && tasks.some((t) => t.stage !== 'done') && guide.agents[0]?.status !== 'done') {
      next =
        'Open Product Map and check the missing or circular prerequisites before starting more work.'
    } else if (focus?.stage === 'stuck') {
      next = `For “${focus.title}”, name the decision and who can make it.`
    } else if (focus?.stage === 'review') {
      next = `Try “${focus.title}” as a customer before marking it verified.`
    } else if (guide.agents[0]?.status !== 'done') {
      if (focus?.slot && agents.some((a) => a.slot === focus.slot && a.status === 'working')) {
        next = `Chat ${focus.slot} is working. Check its progress on “${focus.title}” before starting another chat.`
      } else if (focus?.stage === 'active') {
        next = `Continue “${focus.title}”. Check what already works before starting another chat.`
      } else if (focus?.stage === 'idea') {
        next = `Who would use “${focus.title}”? If it solves a real problem, move it to To build.`
      } else if (focus) {
        next = `Start “${focus.title}”. Write one sentence about what success looks like.`
      } else if (!agents.length) {
        next = tasks.length
          ? 'Your checklist is clear. Pick the next customer problem to solve.'
          : 'New here? Open Build My Team for your first mission. Already working? Check the original chat before sending anything again.'
      }
    }
  }
  return {
    today,
    next,
    accomplished: names(verified),
    yesterday: names(prior),
    other: names(other),
    unfinished: names(open),
    blocked: blockers.join(' ')
  }
}

export function needsInput(agent: Report): boolean {
  return agent.status === 'blocked' || agent.status === 'waiting'
}

export function brief(reports: readonly Report[]) {
  const agents = [...reports].sort(
    (a, b) =>
      priority[a.status] - priority[b.status] ||
      (needsInput(a) ? (a.since ?? Infinity) - (b.since ?? Infinity) : 0)
  )
  const first = agents[0]
  const waiting = agents.filter(needsInput).length

  if (!first) {
    return {
      agents,
      title: 'No agent updates yet',
      next: 'If you expected an update, check the workspace name and open the original conversation.',
      limit: 'An empty list does not mean work has stopped.'
    }
  }
  if (waiting) {
    return {
      agents,
      title: waiting === 1 ? `${first.name} needs you` : `${waiting} agents need you`,
      next: `Open the waiting ${first.name} conversation. Check what would change before you respond.`,
      limit: 'The status doesn’t say whether this is a question or a request for permission.',
      question:
        'What decision do you need from me? Explain what would change, who it affects and whether we can undo it.'
    }
  }
  if (first.status === 'unknown') {
    return {
      agents,
      title: 'Check the original conversation',
      next: 'Look for a question or an error before starting the same work again.',
      limit: 'At least one status is unverifiable.'
    }
  }
  if (first.status === 'done') {
    return {
      agents,
      title: `Review ${first.name}’s work`,
      next: 'Open the original chat. Compare the result with what you asked for.',
      limit:
        'Orca reports the work as done. That doesn’t prove the change works, passed tests or went live.',
      question:
        'What did you finish, what did you check, and what is still uncertain? Explain in plain English without making any more changes.'
    }
  }
  return {
    agents,
    title: agents.length === 1 ? `${first.name} is working` : 'Work is in progress',
    next: 'While you wait, write down the one thing a customer should be able to do when this is ready.',
    limit: 'A working status doesn’t show progress or how much time is left.',
    question: 'What should I be able to try when you finish, and how will I know it worked?'
  }
}
