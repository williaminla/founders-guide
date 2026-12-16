import { atom, Button, Collapsible, read, set, Stack, Text } from 'orca'

const rounds = [
  {
    title: 'The quiet second week',
    question: '100 people tried your app. Three returned. You have one afternoon. What do you do?',
    choices: [
      [
        'Add reminders',
        'A reminder might help people remember. It can also mask a reason they chose not to return. Ask first.'
      ],
      [
        'Talk to both groups',
        'Compare a returner with someone who left. Ask what each did the next time the problem occurred. Two stories are clues, not a trend.'
      ],
      [
        'Invite 100 more',
        'More trials can test demand, but first decide what to observe or you may learn nothing new.'
      ]
    ],
    lesson: 'What would count as a useful second visit? Some tasks only happen once.'
  },
  {
    title: 'The five-minute shortcut',
    question:
      'A shortcut saves five minutes per run but takes 40 minutes to set up. You expect to use it once a week.',
    choices: [
      [
        'Build it now',
        'You break even after eight runs, assuming no maintenance. A recurring hassle might still be worth removing.'
      ],
      [
        'Keep doing it by hand',
        'You keep 40 minutes today. Revisit the choice if the routine lasts longer than eight weeks.'
      ],
      [
        'Try one smaller step',
        'Time a simple version first. A smaller saving may pay back sooner if setup is quick.'
      ]
    ],
    lesson: 'What does your own shortcut cost to set up, check and maintain?'
  },
  {
    title: 'The confident demo',
    question:
      'An agent says the feature works. A tester gets a blank page. Your demo is in ten minutes.',
    choices: [
      [
        'Show a known working version',
        'A reliable demo buys time. Say what is missing so nobody mistakes the old version for a fix.'
      ],
      [
        'Try to reproduce it',
        'A sample run may narrow the cause. Leave time for a fallback if the problem remains.'
      ],
      [
        'Trust the agent',
        'One successful test cannot explain the blank page. Keep the feature unverified until you can repeat the tester’s steps.'
      ]
    ],
    lesson: 'Which failure would make you pause a demo?'
  },
  {
    title: 'Two builders, one screen',
    question: 'You and a partner have different ideas for the first screen. Which one gets built?',
    choices: [
      [
        'Build both',
        'You can compare real interactions, but now you have two versions to maintain. Decide how you will pick one.'
      ],
      [
        'Test two sketches',
        'Ask someone to point to the first action. This tests clarity cheaply, not whether the feature works.'
      ],
      [
        'Pick the simpler one',
        'It may be faster to build. Agree on what would make you change your minds.'
      ]
    ],
    lesson: 'What is one question a sketch could answer before you write code?'
  }
]
const game = atom({ index: 0, answer: -1 })
export function resetSimulator() {
  set(game, { index: 0, answer: -1 })
}
export function Simulator({ feature }: { feature?: string }) {
  const { index, answer } = read(game)
  const round = rounds[index]
  const choice = round.choices[answer]
  return (
    <Collapsible title="Founder Simulator" description={round.title}>
      <Stack gap="sm">
        <Text muted size="xs">
          Practice only · {index + 1} of {rounds.length} · Choices aren’t saved
        </Text>
        <Text weight="medium">{round.question}</Text>
        {choice ? (
          <Stack gap="xs">
            <Text weight="semibold">{choice[0]}</Text>
            <Text>{choice[1]}</Text>
            <Text weight="medium">
              {feature ? `For “${feature}”: ` : 'Your turn: '}
              {round.lesson}
            </Text>
            <Button size="sm" variant="outline" onPress={() => set(game, { index, answer: -1 })}>
              Try another choice
            </Button>
          </Stack>
        ) : (
          round.choices.map(([label], i) => (
            <Button
              key={label}
              size="sm"
              variant="outline"
              onPress={() => set(game, { index, answer: i })}
            >
              {label}
            </Button>
          ))
        )}
        <Button
          size="sm"
          variant="ghost"
          onPress={() => set(game, { index: (index + 1) % rounds.length, answer: -1 })}
        >
          {index === rounds.length - 1 ? 'Back to the first scenario' : 'Next scenario'}
        </Button>
      </Stack>
    </Collapsible>
  )
}
