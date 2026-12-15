import { defineCheck, hostError } from 'orca/testing'

const workspace = {
  workspaceId: 'folder:demo',
  displayName: 'Customer onboarding',
  branch: '',
  terminals: []
}

function scenario(...states: string[]) {
  return {
    'workspace.readContext': workspace,
    'agents.list': {
      agents: states.map((state, index) => ({
        agent: ['codex', 'claude', 'gemini'][index] ?? null,
        state,
        terminalId: null,
        title: null,
        stateStartedAt: Date.now() - (index + 1) * 120000
      }))
    }
  }
}

export default defineCheck({
  decision: { results: scenario('working', 'blocked', 'done') },
  review: { results: scenario('done'), theme: 'dark' },
  working: { results: scenario('working') },
  waiting: { results: scenario('waiting', 'blocked'), theme: 'dark' },
  empty: { results: scenario() },
  unselected: { results: { 'workspace.readContext': null } },
  disconnected: {
    results: {
      'workspace.readContext': workspace,
      'agents.list': () => {
        throw hostError('unavailable')
      }
    }
  }
})
