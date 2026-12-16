import { Button, Collapsible, Stack, Text, Textarea } from 'orca'

export const noteLimit = 160
export type TaskReminder = { decision?: string; nextCheck?: string }

type Props = {
  task: TaskReminder & { title: string; stage: string }
  edit: (field: keyof TaskReminder, value: string) => void
  resume: () => void
}

export function TaskNotes({ task, edit, resume }: Props) {
  return (
    <Collapsible
      title={`Pick up later: ${task.title}`}
      description={
        task.nextCheck?.trim() || task.decision?.trim() || 'Add a decision or next check'
      }
    >
      <Stack gap="xs">
        <Text muted size="xs">
          Leave out sensitive details. These notes stay out of handoffs and don’t approve anything.
        </Text>
        <Textarea
          label="What I decided"
          rows={2}
          maxLength={noteLimit}
          placeholder="Let customers try the app before signing up."
          value={task.decision ?? ''}
          onChange={(v) => edit('decision', v)}
        />
        <Textarea
          label="What to check next"
          rows={2}
          maxLength={noteLimit}
          placeholder="Try the demo on a phone."
          value={task.nextCheck ?? ''}
          onChange={(v) => edit('nextCheck', v)}
        />
        {task.stage === 'stuck' && task.decision?.trim() && (
          <Button variant="outline" size="sm" onPress={resume}>
            Move to Building
          </Button>
        )}
      </Stack>
    </Collapsible>
  )
}
