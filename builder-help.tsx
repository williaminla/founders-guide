import { atom, Button, Collapsible, read, Select, set, Stack, Text } from 'orca'
import type { Snapshot } from './orca-status'

const terms = {
  workspace: [
    'Workspace',
    'The project or folder you have open in Orca.',
    'Two workspaces can have similar names but different contents. Check the selected one before asking for edits.'
  ],
  agent: [
    'Agent',
    'An AI helper that can do work in a chat.',
    'Codex is an agent. A terminal is a place to run programs; an open terminal alone doesn’t mean Codex is working.'
  ],
  permission: [
    'Permission',
    'Access you give a tool to do something.',
    'Reading a file and changing it are different permissions. Check whether access lasts for one action or future actions too.'
  ],
  preview: [
    'Preview',
    'A version you can try before sharing a change.',
    'A preview can still use real services. Ask for sample data before testing payments or sending messages.'
  ],
  prerequisite: [
    'Prerequisite',
    'Something you need to check first.',
    'Before testing a password reset, check that someone can create an account.'
  ],
  verified: [
    'Verified',
    'You tried the feature and saw the result you expected.',
    'A finished chat is a reason to check the work. It isn’t proof that the feature works.'
  ],
  live: [
    'Live',
    'The version available to the people you intended to reach.',
    'A change in a preview may not be on the published site. Check the address your users actually visit.'
  ],
  deployment: [
    'Deployment',
    'Putting a version of your app somewhere it can run.',
    'A deployment can be for testing or for real users. Check which before approving it.'
  ],
  branch: [
    'Branch',
    'A separate line of changes in a project.',
    'Two branches can show different versions of the same screen. Check which one your preview uses.'
  ],
  commit: [
    'Commit',
    'A recorded checkpoint of selected changes in Git, the project history.',
    'Saving a file doesn’t automatically create a commit. A commit alone doesn’t mean a backup exists elsewhere.'
  ],
  rollback: [
    'Rollback',
    'Returning to an earlier version.',
    'Going back to older code won’t necessarily undo changes to customer data or emails already sent.'
  ],
  error: [
    'Error',
    'A message that something didn’t go as expected.',
    'A page can show an error after an action succeeded. Check for the result before trying again.'
  ]
}
type Term = keyof typeof terms
export function Explain({ term }: { term: Term }) {
  const [name, meaning, example] = terms[term]
  return (
    <Collapsible title={`Explain “${name}”`}>
      <Text>{meaning}</Text>
      <Text muted>{example}</Text>
    </Collapsible>
  )
}

const paths = {
  workspace: [
    'I can’t see my project status',
    'Select the right project in Orca’s sidebar. Check the workspace name and the original conversation.',
    'If status is still unavailable, follow the message above. Missing status doesn’t mean work stopped.',
    'workspace'
  ],
  start: [
    'I don’t know what to build next',
    'Pick one thing a person should be able to do. Open Plan a first version for an example, or Build with me for an existing feature.',
    'If something must work first, open Product Map and check “Verify before”.',
    'prerequisite'
  ],
  missing: [
    'I can’t find my agent',
    'Check the workspace name and look for the original conversation. If you haven’t started one, open How do I open an agent?',
    'If the chat is there but the list is empty, use Check for agents when available. Don’t resend work just because it’s missing here.',
    'agent'
  ],
  quiet: [
    'I’m not sure if my agent is working',
    'Read the last message in the original chat. Look for a question, an error or a request to sign in. Time alone doesn’t tell you if work stopped.',
    'If you see no request, check the connection before starting another chat. Ask what finished and what is still running.',
    'agent'
  ],
  request: [
    'It’s asking me for something',
    'Read the request in the original chat. Is it asking for a choice or permission to act? Leave it unapproved if you’re unsure.',
    'Ask: “What would change, who could be affected and how could we undo it? Explain without taking action.”',
    'permission'
  ],
  error: [
    'I see an error',
    'Check whether the action already happened before retrying, especially if it sends a message or takes payment.',
    'Describe the last step, the expected result and what happened instead. Leave out private details and raw logs.',
    'error'
  ],
  wrong: [
    'The result looks wrong',
    'Check that you opened the intended preview. Compare one action with the test you wrote.',
    'If the test failed, open Build with me → It didn’t work at the testing step. Keep the feature unverified.',
    'preview'
  ],
  lost: [
    'I’m worried I lost my work',
    'Pause edits. Keep the current window open. Check the workspace and, if shown, the branch name before restoring anything.',
    'For a removed Guide feature, try Edit features → Undo removal if available. For app files, ask what recovery copies exist before using one. Guide autosave is not an app backup.',
    'commit'
  ],
  words: [
    'I don’t understand the answer',
    'Choose a word below or ask the agent to explain one sentence using an example from your project.',
    'Ask: “What will someone using my app notice? What still needs checking? Please explain without changing anything.”',
    'verified'
  ]
} as const
type Path = keyof typeof paths
const selected = atom<Path | null>(null)
const word = atom<Term | null>(null)
export function resetHelp() {
  set(selected, null)
  set(word, null)
}
function suggest(view: Snapshot): Path {
  if (view.kind !== 'ready') {
    return 'workspace'
  }
  if (view.agents.some((a) => a.status === 'waiting' || a.status === 'blocked')) {
    return 'request'
  }
  if (view.agents.some((a) => a.status === 'unknown')) {
    return 'quiet'
  }
  if (view.agents.some((a) => a.status === 'done')) {
    return 'words'
  }
  return view.agents.length ? 'quiet' : 'start'
}
export function BuilderHelp({ view }: { view: Snapshot }) {
  const path = read(selected) ?? suggest(view)
  const [, first, follow, term] = paths[path]
  const current = read(word) ?? term
  const [, meaning, example] = terms[current]
  return (
    <Collapsible title="I’m stuck" description="Find a next step or explain a word">
      <Stack gap="sm">
        <Select
          label="What’s happening?"
          value={path}
          options={Object.entries(paths).map(([value, [label]]) => ({ value, label }))}
          onChange={(v) => {
            if (Object.hasOwn(paths, v)) {
              set(selected, v as Path)
              set(word, null)
            }
          }}
        />
        <Stack key={path} gap="xs">
          <Text weight="medium">Try this first</Text>
          <Text>{first}</Text>
          <Collapsible title="Still stuck?">
            <Text>{follow}</Text>
          </Collapsible>
        </Stack>
        <Select
          label="Explain a word"
          value={current}
          options={Object.entries(terms).map(([value, [label]]) => ({ value, label }))}
          onChange={(v) => {
            if (Object.hasOwn(terms, v)) {
              set(word, v as Term)
            }
          }}
        />
        <Text>{meaning}</Text>
        <Text muted>{example}</Text>
        {(read(selected) || read(word)) && (
          <Button size="sm" variant="ghost" onPress={resetHelp}>
            Use suggested help
          </Button>
        )}
        <Text muted size="xs">
          These are suggestions, not a diagnosis. Nothing is sent or changed.
        </Text>
      </Stack>
    </Collapsible>
  )
}
