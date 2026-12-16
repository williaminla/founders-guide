import { atom, Button, Collapsible, read, Select, set, Stack, Text, Textarea } from 'orca'

const seats = [
  [
    'customer',
    'Customer',
    'What would I stop doing if I used this?',
    'Ask someone to walk you through the last time they faced the problem.'
  ],
  [
    'skeptic',
    'Skeptic',
    'Which assumption would sink the idea if it were wrong?',
    'Write one result that would change your mind before trying it.'
  ],
  [
    'designer',
    'Designer',
    'Can someone find the first step without a hint?',
    'Show a sketch for five seconds. Ask where they would start.'
  ],
  [
    'engineer',
    'Engineer',
    'What happens when a step fails halfway through?',
    'Request a walkthrough with sample data and a recovery plan.'
  ],
  [
    'investor',
    'Investor',
    'What does serving one more person cost?',
    'List the time and expenses for one trial. Compare that with the value it creates.'
  ],
  [
    'minimalist',
    'Minimalist',
    'What could disappear without losing the main benefit?',
    'Cross out one feature on paper. Try describing the product without it.'
  ],
  [
    'visionary',
    'Visionary',
    'What new habit might this make possible?',
    'Describe a day three years from now. Try one part manually today.'
  ]
].map(([value, label, question, experiment]) => ({ value, label, question, experiment }))

const blank = { first: 'customer', second: 'minimalist', draft: null as string | null }
const discussion = atom(blank)
export function resetCouncil() {
  set(discussion, blank)
}
export function Council() {
  const state = read(discussion)
  const pair = [state.first, state.second].map((id) => seats.find((s) => s.value === id)!)
  return (
    <Collapsible title="Founder Council" description={`${pair[0].label} + ${pair[1].label}`}>
      <Stack gap="sm">
        <Text>
          Compare two ways to think about your next decision. These are written prompts, not
          independent opinions or customer evidence.
        </Text>
        {(['first', 'second'] as const).map((key, i) => (
          <Stack gap="xs" key={key}>
            <Select
              label={i ? 'Second perspective' : 'First perspective'}
              value={state[key]}
              options={seats
                .filter((s) => s !== pair[1 - i])
                .map(({ value, label }) => ({ value, label }))}
              onChange={(v) => {
                if (seats.some((s) => s.value === v && s !== pair[1 - i])) {
                  set(discussion, { ...state, [key]: v, draft: null })
                }
              }}
            />
            <Text weight="semibold">{pair[i].question}</Text>
            <Text>{pair[i].experiment}</Text>
          </Stack>
        ))}
        <Text>
          Which experiment could change your decision with the least work? Try that one first.
        </Text>
        {state.draft === null ? (
          <Button
            size="sm"
            onPress={() =>
              set(discussion, {
                ...state,
                draft: [
                  'My decision: [describe it without private details]',
                  ...pair.map((s) => `${s.label}: ${s.question}`),
                  'Compare these perspectives. Separate evidence from guesses. Explain the biggest disagreement and propose one cheap experiment. Do not take any actions.'
                ].join('\n')
              })
            }
          >
            Prepare a council prompt
          </Button>
        ) : (
          <>
            <Textarea
              label="Council prompt to copy"
              rows={8}
              maxLength={1000}
              value={state.draft}
              onChange={(v) => set(discussion, { ...state, draft: v.slice(0, 1000) })}
            />
            <Button
              size="sm"
              variant="outline"
              onPress={() => set(discussion, { ...state, draft: null })}
            >
              Discard prompt
            </Button>
          </>
        )}
        <Text muted size="xs">
          Review before copying. Changing perspectives clears edits. Nothing is saved or sent.
        </Text>
      </Stack>
    </Collapsible>
  )
}
