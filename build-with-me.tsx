import { atom, Box, Button, Collapsible, Input, read, Select, set, Stack, Text } from 'orca'
import { focusTask, prerequisite } from './briefing'
import type { SavedTask } from './feature-records'

type Feature = SavedTask & { id: number }
type Props = {
  tasks: Feature[]
  update: (id: number, patch: Partial<Feature>) => void
  edit: (id: number, patch: { nextCheck: string }) => void
}
const choice = atom(0)
export function chooseBuild(id = 0) {
  set(choice, id)
}

export function BuildWithMe({ tasks, update, edit }: Props) {
  const task = tasks.find((t) => t.id === read(choice)) ?? focusTask(tasks) ?? tasks[0]
  if (!task) {
    return null
  }
  const prior = prerequisite(tasks, task)
  const blocked = task.requires && prior?.stage !== 'done'
  const check = task.nextCheck?.trim()
  const move = (stage: string) => {
    chooseBuild(task.id)
    update(task.id, { stage })
  }
  const next = focusTask(tasks)
  return (
    <Collapsible title="Build with me" description={task.title}>
      <Stack gap="sm">
        <Select
          label="Feature to work on"
          value={String(task.id)}
          options={tasks.map((t) => ({ label: t.title, value: String(t.id) }))}
          onChange={(v) => chooseBuild(Number(v))}
        />
        <Text muted size="xs">
          You control the board. Nothing here sends a message, changes your app or publishes it.
        </Text>
        <Stack key={task.id} gap="sm">
          {task.stage === 'done' ? (
            <>
              <Text tone="success" weight="medium">
                {`You verified “${task.title}”.`}
              </Text>
              <Text>
                {task.live
                  ? 'You also marked it live.'
                  : 'Verified doesn’t mean live. Confirm availability separately in Edit features.'}
              </Text>
              {next && (
                <Button size="sm" onPress={() => chooseBuild(next.id)}>
                  Continue with {next.title}
                </Button>
              )}
              <Button size="sm" variant="outline" onPress={() => move('review')}>
                Reopen for testing
              </Button>
            </>
          ) : blocked ? (
            <>
              <Text tone="warning">
                {prior
                  ? `Verify “${prior.title}” first. This feature depends on it.`
                  : 'The prerequisite is missing. Check Product Map or undo removal in Edit features.'}
              </Text>
              {prior && (
                <Button size="sm" onPress={() => chooseBuild(prior.id)}>
                  Work on {prior.title}
                </Button>
              )}
            </>
          ) : task.stage === 'stuck' ? (
            <>
              <Text weight="medium">What needs a decision?</Text>
              <Text>
                {task.decision?.trim() ||
                  'Write down the choice in Edit features → Pick up later. Ask what would change and how to undo it.'}
              </Text>
              <Text>
                Resolve the question in the original chat. This button only changes your board.
              </Text>
              <Button size="sm" onPress={() => move('active')}>
                I resolved it · resume building
              </Button>
            </>
          ) : (
            <>
              <Input
                label="How will I test this?"
                value={task.nextCheck ?? ''}
                maxLength={160}
                placeholder="Add a task. Reopen the list. It appears once."
                onChange={(v) => edit(task.id, { nextCheck: v.slice(0, 160) })}
              />
              {task.stage === 'review' ? (
                <>
                  <Text weight="semibold">3 of 3 · Try it yourself</Text>
                  <Text>
                    Use a preview with sample data. Try your check above, then try one mistake, like
                    leaving a required field blank.
                  </Text>
                  <Collapsible title="It didn’t work">
                    <Text>Tell your agent what surprised you. Leave out private information.</Text>
                    <Text>
                      “I tried [steps]. I expected [result] but saw [what happened]. Explain why and
                      suggest one small fix before editing.”
                    </Text>
                    <Button variant="outline" size="sm" onPress={() => move('active')}>
                      Return to Building
                    </Button>
                  </Collapsible>
                  <Button size="sm" disabled={!check} onPress={() => move('done')}>
                    I tested it and it works
                  </Button>
                </>
              ) : task.stage === 'active' ? (
                <>
                  <Text weight="semibold">2 of 3 · Build one small change</Text>
                  <Text>
                    Check the original chat first. If work is already underway, wait for a preview.
                    Otherwise, review the plan before asking for this change.
                  </Text>
                  <Collapsible title="What can I ask my agent?">
                    <Text>
                      “Build only this feature: {task.title}. Keep unrelated work intact. Show me
                      how to try it with sample data. Don’t publish it.”
                    </Text>
                  </Collapsible>
                  <Button size="sm" onPress={() => move('review')}>
                    I have a preview to test
                  </Button>
                  <Button size="sm" variant="outline" onPress={() => move('stuck')}>
                    I need a decision
                  </Button>
                </>
              ) : (
                <>
                  <Text weight="semibold">1 of 3 · Ask for a plan</Text>
                  <Text>
                    Describe one result you can see. Review this example before copying it into your
                    own chat. Remove anything private.
                  </Text>
                  <Box background="muted" padding="sm" radius="md">
                    <Text>
                      “I want to build: {task.title}.{' '}
                      {check ? `My test: ${check}` : 'Suggest a simple test.'} Explain the smallest
                      first change and what could go wrong. Don’t edit anything yet.”
                    </Text>
                  </Box>
                  <Collapsible title="How do I know the plan is small enough?">
                    <Text>
                      If the goal is saving one task, you should be able to add it and reopen it.
                      Reminders and sharing can wait. Ask for a smaller plan if you can’t explain
                      the result.
                    </Text>
                  </Collapsible>
                  <Button size="sm" disabled={!check} onPress={() => move('active')}>
                    I reviewed the plan · mark Building
                  </Button>
                </>
              )}
            </>
          )}
        </Stack>
      </Stack>
    </Collapsible>
  )
}
