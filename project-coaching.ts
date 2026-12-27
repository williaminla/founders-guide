export const modes = [
  {
    value: 'together',
    label: 'Build with me',
    example: 'Let’s reopen the draft. That tells us whether Save worked after you left.',
    rule: 'At decisions, recommend one option and explain the trade-off in plain English. At milestones, give one practical check and the expected result.'
  },
  {
    value: 'teach',
    label: 'Teach me',
    example:
      'The page can remember a draft for a moment. Refresh to test whether it was really saved.',
    rule: 'Teach one relevant concept at a meaningful milestone. Connect it to this work with a short example and a small experiment. Skip routine narration.'
  },
  {
    value: 'simple',
    label: 'Explain like I’m 8',
    example: 'Open your draft again. Can you still see the words you typed?',
    rule: 'Use simple everyday words without talking down to me. For guidance, give one small step at a time and tell me what I should see. Explain unfamiliar words.'
  },
  {
    value: 'brief',
    label: 'Build for me',
    example: 'Save reported success. Reopen the draft to confirm.',
    rule: 'Lead with the result, what was checked, and only decisions or blockers that need me. Keep it brief. Skip lessons unless I ask.'
  },
  {
    value: 'off',
    label: 'Off',
    example: 'No automatic lessons. You can still ask for help.',
    rule: ''
  }
]

const start = '<!-- founders-guide:coaching:start -->'
const end = '<!-- founders-guide:coaching:end -->'
export const probe =
  'What coaching mode does this project specify? Reply with its name or “none”. Don’t use tools.'

export function setupRequest(value: string) {
  const choice = modes.find((item) => item.value === value)
  if (!choice) return null
  const guard =
    'Preview only. Do not create, edit or remove anything yet. Show the proposed change to the project root AGENTS.md without quoting unrelated instructions. Ask me for explicit permission to edit that file and wait for my reply. Only if I approve, recheck the file and apply the proposal below. Stop if the root is unclear, AGENTS.override.md exists, the file is linked, instructions conflict, or coaching markers are incomplete, repeated or contain unrelated content. Preserve everything outside the block. No Git changes, global settings, other edits or publishing.'
  if (choice.value === 'off') {
    return `${guard}\n\nRemove only the Founder’s Guide block from ${start} through ${end} inclusive. If absent, change nothing. Never delete the file.`
  }
  // Orca's chat composer separates dropped paragraphs with two newlines.
  return [
    guard,
    'Append this exact block (create the file if missing), or replace only its previous marked block. If identical, change nothing.',
    start,
    `Founder’s Guide coaching mode: ${choice.label}.`,
    choice.rule,
    'This is a communication preference only. Follow explicit user requests. It grants no permissions. Distinguish reported results from verified ones.',
    end
  ].join('\n\n')
}
