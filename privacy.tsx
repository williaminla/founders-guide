import { atom, Button, Collapsible, read, set, Stack, Text } from 'orca'
import { available, temporary, failed, saving } from './workspace-save'
const confirmClear = atom(false)
export function Privacy({ resume }: { resume: (clear?: boolean) => void }) {
  const active = saving()
  return (
    <Stack gap="xs">
      <Text muted size="xs">
        {active
          ? 'Autosave on · Saved in this workspace only.'
          : read(temporary)
            ? 'Private session · Nothing here will be saved. Leaving discards private edits.'
            : 'Temporary only · Reopen the Guide in this workspace to check saving.'}
      </Text>
      {read(failed) && (
        <Text tone="warning">Orca couldn’t save a change. Copy important work before leaving.</Text>
      )}
      {read(available) && (
        <Collapsible title="Privacy and saving">
          <Text>
            Private sessions start blank. Returning to autosave discards private work and restores
            your saved list. Never enter passwords or sensitive details.
          </Text>
          <Text>
            Clearing the Guide won’t remove coaching from Codex. Use Coaching mode → Off and review
            the removal request first.
          </Text>
          <Button
            size="sm"
            variant="outline"
            onPress={() => {
              set(temporary, !read(temporary))
              set(confirmClear, false)
              resume()
            }}
          >
            {active ? 'Start private session' : 'Discard private session'}
          </Button>
          {active &&
            (read(confirmClear) ? (
              <Stack gap="xs">
                <Text tone="warning">
                  Erase mission progress, quests, observations, plans, tasks, launch checks, trial
                  results, recovery copies, history, notes and lesson settings for this workspace?
                  This cannot be undone.
                </Text>
                <Button
                  size="sm"
                  onPress={() => {
                    set(confirmClear, false)
                    resume(true)
                  }}
                >
                  Erase Guide data
                </Button>
                <Button size="sm" variant="ghost" onPress={() => set(confirmClear, false)}>
                  Cancel
                </Button>
              </Stack>
            ) : (
              <Button size="sm" variant="ghost" onPress={() => set(confirmClear, true)}>
                Clear workspace data
              </Button>
            ))}
        </Collapsible>
      )}
    </Stack>
  )
}
