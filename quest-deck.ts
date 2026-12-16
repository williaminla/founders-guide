type Quest = { name: string; skill: string; minutes: number; steps: [string, string, string] }
type Path = { value: string; label: string; quests: [Quest, Quest] }
export const paths: Path[] = [
  {
    value: 'business',
    label: 'Build a business',
    quests: [
      {
        name: 'Find your first believer',
        minutes: 20,
        skill: 'Customer discovery',
        steps: [
          'Find someone who faced this problem recently.',
          'Ask what they did last time. Listen before pitching.',
          'Name one thing they actually did that surprised you.'
        ]
      },
      {
        name: 'Trade a promise for proof',
        minutes: 15,
        skill: 'Product judgment',
        steps: [
          'Predict what someone would do if this mattered.',
          'Ask whether they want to set aside ten minutes for a trial.',
          'Compare their action with your guess. A no counts as learning.'
        ]
      }
    ]
  },
  {
    value: 'life',
    label: 'Improve my life',
    quests: [
      {
        name: 'Steal back ten minutes',
        minutes: 10,
        skill: 'Resourcefulness',
        steps: [
          'Pick one chore you dread.',
          'Time the routine once, including setup.',
          'Name one step you could skip without losing the result.'
        ]
      },
      {
        name: 'Try the shortcut twice',
        minutes: 15,
        skill: 'Measurement',
        steps: [
          'Try your shorter routine on a sample.',
          'Repeat it on another example. Include cleanup time.',
          'Compare the time and quality. Decide whether to keep it.'
        ]
      }
    ]
  },
  {
    value: 'automate',
    label: 'Automate something annoying',
    quests: [
      {
        name: 'Teach a robot one chore',
        minutes: 10,
        skill: 'Delegation',
        steps: [
          'Pick one repeatable chore. Invent a safe example.',
          'Describe the starting point and the exact result.',
          'Write down where the agent must stop for your approval.'
        ]
      },
      {
        name: 'Catch the odd one out',
        minutes: 10,
        skill: 'Testing',
        steps: [
          'Create an example with a missing detail.',
          'Ask for a walkthrough only, with no real changes.',
          'Check whether the plan stops to ask instead of guessing.'
        ]
      }
    ]
  },
  {
    value: 'fun',
    label: 'Create something fun',
    quests: [
      {
        name: 'Design a tiny surprise',
        minutes: 10,
        skill: 'Creative direction',
        steps: [
          'Pick one feeling: delight, curiosity or relief.',
          'Sketch the moment just before the surprise.',
          'Sketch what changes after one tap. Cut everything else.'
        ]
      },
      {
        name: 'The replay test',
        minutes: 10,
        skill: 'Observation',
        steps: [
          'Let a friend try the moment without a hint.',
          'Watch what they do after it ends.',
          'Compare their reaction with the feeling you chose.'
        ]
      }
    ]
  },
  {
    value: 'learn',
    label: 'Learn how technology works',
    quests: [
      {
        name: 'Follow one click',
        minutes: 10,
        skill: 'Technical curiosity',
        steps: [
          'Choose a button. Guess what pressing it changes.',
          'Try it with sample data. Refresh the preview.',
          'Explain what stayed and what disappeared in your own words.'
        ]
      },
      {
        name: 'Teach it back',
        minutes: 10,
        skill: 'Clarity',
        steps: [
          'Explain the click to a friend without technical words.',
          'Ask them to predict what a second click does.',
          'Test their guess together and revise your explanation.'
        ]
      }
    ]
  },
  {
    value: 'partner',
    label: 'Build with a partner',
    quests: [
      {
        name: 'Draw the same finish line',
        minutes: 15,
        skill: 'Alignment',
        steps: [
          'Each describe success in one sentence, separately.',
          'Compare the two answers. Find one difference.',
          'Agree on one test you can both watch.'
        ]
      },
      {
        name: 'Swap seats',
        minutes: 15,
        skill: 'Collaboration',
        steps: [
          'Choose who builds and who tests.',
          'Let the tester try the preview without coaching.',
          'Swap roles and agree on the smallest improvement.'
        ]
      }
    ]
  },
  {
    value: 'community',
    label: 'Help my community',
    quests: [
      {
        name: 'Find the invisible queue',
        minutes: 20,
        skill: 'Empathy',
        steps: [
          'Ask a volunteer what people repeatedly need help with.',
          'Trace one example without recording personal details.',
          'Ask which step they wish nobody had to do.'
        ]
      },
      {
        name: 'Try it without a guide',
        minutes: 15,
        skill: 'Accessibility',
        steps: [
          'Choose a common task and a sample request.',
          'Try the task with just a keyboard and larger text.',
          'Share the biggest barrier with a volunteer and ask what you missed.'
        ]
      }
    ]
  }
]
