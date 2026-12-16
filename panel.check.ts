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
  product: {
    results: scenario('working'),
    persisted: {
      workspace: {
        checklist: [
          {
            featureId: 1,
            title: 'Create an account',
            section: 'Accounts',
            stage: 'done',
            live: true
          },
          {
            featureId: 2,
            title: 'Edit a profile',
            section: 'Accounts',
            stage: 'active',
            requires: 1
          },
          {
            featureId: 3,
            title: 'Share a profile',
            section: 'Sharing',
            stage: 'next',
            requires: 2
          },
          { featureId: 4, title: 'Invite friends', section: 'Sharing', stage: 'idea' }
        ]
      }
    }
  },
  morning: {
    results: scenario('working'),
    persisted: {
      workspace: {
        checklist: [
          { title: 'Test the signup form', stage: 'review' },
          { title: 'Choose a cancellation policy', stage: 'stuck' },
          { title: 'Confirm the email layout', stage: 'done' }
        ]
      }
    }
  },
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
