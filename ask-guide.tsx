import { atom, Box, Button, Collapsible, Heading, Input, read, Row, set, Stack, Text } from 'orca'
import { brief, type Report } from './briefing'

const routes = {
  plan: [
    'Plan with the group',
    'Founder’s Guide Team',
    'Bring everyone in to decide what to build.',
    '@everyone What is the smallest useful change? Give me a plan and a test. No edits.'
  ],
  build: [
    'Build or fix something',
    'Guide Builder',
    'Ask one builder how to make the change.',
    'How would you build this? Explain the first step and wait before editing.'
  ],
  design: [
    'Improve the design',
    'Guide Designer',
    'Ask how to make something easier to use.',
    'Where might a beginner get stuck? Suggest one simpler design.'
  ],
  review: [
    'Check the result',
    'Guide Reviewer',
    'Get a second look before you share it.',
    'How can I test this with pretend data? What should I see?'
  ],
  find: [
    'Find my project chat',
    'Founder’s Guide Team',
    'Use the group for everyone. Click a single bot’s name for a side chat.',
    '@everyone What should we work on next? Just suggest one step.'
  ]
}
type Route = keyof typeof routes
type Answer = Route | 'choose' | 'unknown' | 'next' | 'where' | 'learn'
const draft = atom('')
const answer = atom<Answer | null>(null)
export function clearAsk() {
  set(draft, '')
  set(answer, null)
}

function match(value: string): Answer {
  const q = value.toLowerCase().replace(/[’']/g, '')
  if (/\b(where|find|locate|resume|reopen)\b.*\b(chats?|conversation|thread|group)\b/.test(q)) {
    return 'find'
  }
  if (/\b(where am i|which workspace|what project am i in)\b/.test(q)) {
    return 'where'
  }
  if (/\b(what.*next|waiting|needs? me|needs? my attention|status|blocked)\b/.test(q)) {
    return 'next'
  }
  if (/\b(learn|teach|tutorial|practice|how (do i|to) use orca|set up bots)\b/.test(q)) {
    return 'learn'
  }
  if (
    /\b(should we|should i (add|build|change)|plan|brainstorm|prioriti[sz]e|decide|everyone|ideas?)\b/.test(
      q
    )
  ) {
    return 'plan'
  }
  if (/\b(can|could|shall) (i|we|you) (change|add|make|build|remove)\b/.test(q)) {
    return 'choose'
  }
  if (/\b(review(er)?|test(ing)?|check|verify|safe|ship|publish|launch)\b/.test(q)) {
    return 'review'
  }
  if (
    /\b(implement(ation)?|fix|debug|bug|broken|error|code|builder|coding|add|repair|doesnt work)\b/.test(
      q
    )
  ) {
    return 'build'
  }
  if (/\b(design(er)?|layout|style|look|colors?|colours?|easier|ui|ux)\b/.test(q)) {
    return 'design'
  }
  if (/\b(build|make|create|change)\b/.test(q)) {
    return 'build'
  }
  if (/\b(chats?|conversation|thread|group|team|find|resume|talk|founders? guide)\b/.test(q)) {
    return 'find'
  }
  return 'unknown'
}

export function AskGuide({
  workspace,
  reports,
  names
}: {
  workspace?: string
  reports: Report[]
  names: Record<number, string>
}) {
  const status = brief(reports)
  const next = workspace ? status.next : undefined
  const value = read(draft)
  const result = read(answer)
  const labeled = (question: string) =>
    reports.flatMap(({ slot, name }) => {
      const label = slot && names[slot]?.trim()
      const words = (s: string) =>
        ` ${s
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, ' ')
          .trim()} `
      return label && words(label).trim().length >= 3 && words(question).includes(words(label))
        ? [{ slot, name, label }]
        : []
    })
  const matches = result === 'find' ? labeled(value) : []
  const route = result && Object.hasOwn(routes, result) ? routes[result as Route] : null
  const ask = (question: string) => {
    const text = question.trim().slice(0, 240)
    if (text) {
      set(draft, text)
      set(answer, labeled(text).length ? 'find' : match(text))
    }
  }
  const pick = (id: Route) => (
    <Button key={id} size="sm" variant="outline" onPress={() => set(answer, id)}>
      {routes[id][0]}
    </Button>
  )
  return (
    <Stack gap="sm">
      <Heading level={1}>Ask Founder’s Guide</Heading>
      <Input
        label="What are you trying to do?"
        placeholder="Where’s my project chat?"
        value={value}
        maxLength={240}
        onChange={(v) => {
          set(draft, v.slice(0, 240))
          set(answer, null)
        }}
        onSubmit={ask}
      />
      <Row align="center" wrap>
        <Button icon="search" disabled={!value.trim()} onPress={() => ask(value)}>
          Ask
        </Button>
        {!!(value || result) && (
          <Button variant="ghost" onPress={clearAsk}>
            Clear
          </Button>
        )}
      </Row>
      <Text muted size="xs">
        Local suggestions · No AI call. I can’t read or open chats.
      </Text>
      {!result ? (
        <Stack gap="xs" align="stretch">
          {pick('find')}
          <Button variant="outline" size="sm" onPress={() => set(answer, 'unknown')}>
            Who should I ask?
          </Button>
        </Stack>
      ) : (
        <Box background="muted" radius="md" padding="md" gap="sm">
          {matches.length > 0 ? (
            <>
              <Text weight="semibold">Matches your chat labels</Text>
              {matches.slice(0, 5).map((a) => (
                <Text key={a.slot}>
                  {a.name} · Chat {a.slot} · {a.label}
                </Text>
              ))}
              <Text>
                Open the project and compare the chat tabs. Numbers are Guide labels, not Orca tab
                numbers.
              </Text>
            </>
          ) : (
            route && (
              <>
                <Text weight="semibold">Left sidebar → Bots → {route[1]}</Text>
                <Text>{route[2]}</Text>
                <Text muted>
                  Suggested name, not a verified match. Use Search bots to look for your team.
                </Text>
                {result === 'find' && (
                  <>
                    <Text>
                      Looking for an earlier coding chat? Open the project and check its chat tabs.
                      A bot group is separate.
                    </Text>
                    {status.agents.slice(0, 3).map((a, index) => (
                      <Text key={index}>
                        {a.name}
                        {a.slot && names[a.slot] ? ` · ${names[a.slot]}` : ''} ·{' '}
                        {a.status === 'unknown' ? 'status unclear' : a.status}
                      </Text>
                    ))}
                    {reports.length > 0 && (
                      <Text muted size="xs">
                        Orca status only. To label chats, use Show full Guide → Name your chats.
                      </Text>
                    )}
                  </>
                )}
                <Collapsible title="What could I say?">
                  <Text>{route[3]}</Text>
                </Collapsible>
              </>
            )
          )}
          {result === 'choose' && (
            <>
              <Text>Are you deciding what to do or ready to build?</Text>
              {pick('plan')}
              {pick('build')}
            </>
          )}
          {result === 'unknown' && (
            <>
              <Text>Which kind of help do you need?</Text>
              {(Object.keys(routes) as Route[]).map(pick)}
            </>
          )}
          {result === 'where' && (
            <Text>
              {workspace
                ? `Orca calls this workspace “${workspace}”. Check the project name in the left sidebar.`
                : 'I can’t see a workspace. Select a project in Orca’s left sidebar.'}
            </Text>
          )}
          {result === 'next' && (
            <Text>
              {next ??
                'I can’t check the current work. Open the project and check the last chat before starting again.'}
            </Text>
          )}
          {result === 'learn' && (
            <Text>
              {workspace
                ? 'Choose Practice the clicks below. Try making a team without sending a real message.'
                : 'Open a project, then choose Practice the clicks in the Guide.'}
            </Text>
          )}
          {route && (
            <Button size="sm" variant="outline" onPress={() => set(answer, 'unknown')}>
              Try a different chat
            </Button>
          )}
        </Box>
      )}
      {reports.length > 0 && (
        <Box background="muted" radius="md" padding="sm" gap="xs">
          <Heading level={2}>{status.title}</Heading>
          {result !== 'next' && <Text>{status.next}</Text>}
          <Text muted size="xs">
            {status.limit}
          </Text>
        </Box>
      )}
    </Stack>
  )
}
