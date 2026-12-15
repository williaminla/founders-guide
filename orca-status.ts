import { host, on, type HostMethods, type PanelContext } from 'orca'
import type { Report, Status } from './briefing'

type Context = NonNullable<HostMethods['workspace.readContext']['result']>
type Agent = HostMethods['agents.list']['result']['agents'][number]
export type Snapshot =
  | { kind: 'loading' | 'unselected' | 'disconnected' | 'denied' | 'unsupported' }
  | { kind: 'ready'; workspace: string; agents: Report[]; checked: number }

const knownAgents = new Map([
  ['claude', 'Claude Code'],
  ['claude-code', 'Claude Code'],
  ['codex', 'Codex'],
  ['gemini', 'Gemini'],
  ['antigravity', 'Antigravity'],
  ['grok', 'Grok'],
  ['cursor', 'Cursor'],
  ['copilot', 'Copilot'],
  ['pi', 'Pi'],
  ['opencode', 'OpenCode'],
  ['amp', 'Amp'],
  ['aider', 'Aider']
])

function workspaceName(value: string) {
  const name = typeof value === 'string' ? value.trim() : ''
  return /^[\p{L}\p{N}][\p{L}\p{N} .-]{0,47}$/u.test(name) &&
    !/(?:secret|token|password|api.?key|^sk-|[a-z\d]{20})/i.test(name)
    ? name
    : 'Selected workspace'
}

function status(value: unknown): Status {
  switch (value) {
    case 'waiting':
    case 'blocked':
    case 'working':
    case 'done':
      return value
    default:
      return 'unknown'
  }
}

function project(rows: Agent[], checked: number): Report[] {
  if (!Array.isArray(rows) || rows.length > 50) {
    throw new Error('Invalid status list')
  }
  return rows.map(({ agent, state, stateStartedAt }) => ({
    name: knownAgents.get(agent?.toLowerCase() ?? '') ?? 'Agent',
    status: status(state),
    since:
      Number.isSafeInteger(stateStartedAt) && stateStartedAt > 0 && stateStartedAt <= checked
        ? stateStartedAt
        : null
  }))
}

function focusKey(context: Context): string | null {
  if (context.workspaceId) {
    return context.workspaceId
  }
  if (!context.terminals.length) {
    return null
  }
  return JSON.stringify(context.terminals.map((terminal) => terminal.id))
}

export function observe(
  ctx: PanelContext,
  publish: (snapshot: Snapshot, changed?: boolean) => void
) {
  let lastFocus: string | null = null
  let revision = 0
  let pending = false
  const options = { signal: ctx.signal, timeoutMs: 5000 }

  async function refresh(clear = false) {
    if (ctx.signal.aborted) {
      return
    }
    const request = ++revision
    if (clear) {
      publish({ kind: 'loading' })
    }
    if (pending) {
      return
    }
    pending = true
    const current = () => request === revision && !ctx.signal.aborted
    try {
      if (!host.has('workspace.readContext') || !host.has('agents.list')) {
        publish({ kind: 'unsupported' })
        return
      }
      const before = await host.call('workspace.readContext', {}, options)
      if (!current()) {
        return
      }
      if (!before) {
        publish({ kind: 'unselected' })
        return
      }
      // Some panels receive no path-free ID. A name or branch cannot prove focus.
      const key = focusKey(before)
      if (!key) {
        publish({ kind: 'disconnected' })
        return
      }
      const result = await host.call('agents.list', {}, options)
      if (!current()) {
        return
      }
      const after = await host.call('workspace.readContext', {}, options)
      if (!current()) {
        return
      }
      if (!after || focusKey(after) !== key) {
        publish({ kind: 'disconnected' })
        return
      }
      const checked = Date.now()
      const changed = key !== lastFocus
      lastFocus = key
      publish(
        {
          kind: 'ready',
          workspace: workspaceName(before.displayName),
          agents: project(result.agents, checked),
          checked
        },
        changed
      )
    } catch (error) {
      if (!current()) {
        return
      }
      const code = error instanceof Error && 'code' in error ? error.code : null
      const denied =
        code === 'capability_denied' || code === 'consent_required' || code === 'not_permitted'
      publish({ kind: denied ? 'denied' : 'disconnected' })
    } finally {
      pending = false
      if (!current() && !ctx.signal.aborted) {
        void refresh()
      }
    }
  }

  ctx.subscriptions.push(
    on('workspace.changed', () => void refresh(true)),
    on('agent.status.changed', () => void refresh())
  )
  void refresh()
  return () => void refresh(true)
}
