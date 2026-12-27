import { atom, Button, Collapsible, read, RelativeTime, Row, set, Stack, Text } from 'orca'
import type { brief, Report } from './briefing'

type Summary = ReturnType<typeof brief>
type Item = { id: number; title: string; stage: string; slot?: number }
export const mentorFocus = atom(0)
export const shownCheck = atom(0)
const matching = atom(0)
type Match = { id: number; slot: number }
const candidate = atom<Match | null | undefined>(undefined)
const lostLink = atom(false)
export const confirmed = atom<Match | null>(null)

export function stopMatching() {
  set(lostLink, false)
  set(matching, 0)
  set(candidate, undefined)
  set(confirmed, null)
}

export function focusOn(id = 0) {
  set(mentorFocus, id)
  set(shownCheck, 0)
  stopMatching()
}

export function matchTarget(tasks: Item[]) {
  const id = read(matching)
  const task = tasks.find((t) => t.id === id && t.stage !== 'done' && !t.slot)
  if (task && tasks.filter((t) => t.title === task.title).length === 1) {
    return { id, title: task.title }
  }
}

export function syncFocus<T extends Item>(
  tasks: T[],
  agents: Report[],
  names: Record<number, string>,
  possible?: Match
) {
  const slots = new Set(agents.map((a) => a.slot))
  if (agents.some((a) => a.status === 'waiting' || a.status === 'blocked')) {
    set(shownCheck, 0)
  }
  if (read(matching)) {
    const link = read(confirmed)
    const match =
      possible && possible.id === read(matching) && !tasks.some((t) => t.slot === possible.slot)
        ? possible
        : null
    if (link && link.slot !== match?.slot) {
      stopMatching()
      set(lostLink, true)
    } else {
      set(candidate, match)
    }
  }
  return {
    tasks: tasks.map((t) => (t.slot && !slots.has(t.slot) ? { ...t, slot: undefined } : t)),
    names: Object.fromEntries(Object.entries(names).filter(([id]) => slots.has(Number(id))))
  }
}

export function ChatMatch({
  focus,
  status,
  compare
}: {
  focus: { id: number; title: string; slot?: number }
  status: Summary
  compare: () => void
}) {
  const proposal = read(candidate)
  const running = read(matching) === focus.id
  const agent = status.agents.find((a) => a.slot && a.slot === (focus.slot ?? proposal?.slot))
  if (focus.slot && agent) {
    return (
      <Row align="center" justify="between" wrap>
        <Text muted size="xs">{`Linked: ${agent.name} · Chat ${agent.slot}`}</Text>
        {read(confirmed) && (
          <Button size="sm" variant="ghost" onPress={stopMatching}>
            Unlink chat
          </Button>
        )}
      </Row>
    )
  }
  if (!running) {
    return (
      <>
        {read(lostLink) && (
          <Text muted size="xs">
            I can’t confirm the same chat and task anymore. I’ll use your board.
          </Text>
        )}
        {status.agents.length > 0 && (
          <Collapsible title="Find a matching chat">
            <Text>
              Compare this feature with task names Orca reports. No chat messages are read. Matching
              stops when you switch focus or close the Guide.
            </Text>
            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                set(lostLink, false)
                set(matching, focus.id)
                compare()
              }}
            >
              Compare task names
            </Button>
          </Collapsible>
        )}
      </>
    )
  }
  return (
    <Stack gap="xs">
      {proposal && agent ? (
        <>
          <Text>{`${agent.name} · Chat ${agent.slot} has a task named “${focus.title}”. Is this the right chat?`}</Text>
          <Text size="xs" muted>
            Chat numbers are local to the Guide. Check the original chat before linking.
          </Text>
          {agent.since && (
            <Text size="xs" muted>
              {`Orca: ${agent.status} · `}
              <RelativeTime at={agent.since} />
            </Text>
          )}
          <Button
            size="sm"
            variant="outline"
            onPress={() => {
              if (read(candidate) === proposal && read(mentorFocus) === proposal.id) {
                set(confirmed, proposal)
              }
            }}
          >
            Link for now
          </Button>
        </>
      ) : (
        <Text>
          {proposal === undefined
            ? 'Checking task names…'
            : status.agents.some((a) => a.slot)
              ? 'No single match. I’ll use your board. To choose a chat yourself, open Show full Guide → Edit features.'
              : 'No single match. Orca hasn’t identified a chat I can link. I’ll use your board.'}
        </Text>
      )}
      <Button size="sm" variant="ghost" onPress={stopMatching}>
        Stop matching
      </Button>
    </Stack>
  )
}

export function forgetFocus(id: number) {
  if (read(mentorFocus) === id) {
    focusOn()
  }
}
