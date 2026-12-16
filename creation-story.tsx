import { atom, Button, Checkbox, Collapsible, Input, read, set, Stack, Text, Textarea } from 'orca'
import type { ChecklistEntry } from './briefing'

const blank = { before: '', next: '', selected: [] as string[], draft: null as string | null }
const story = atom(blank)
export function resetStory() {
  set(story, blank)
}

export function CreationStory({ tasks, skills }: { tasks: ChecklistEntry[]; skills: string[] }) {
  const data = read(story)
  const milestones = tasks
    .filter((t) => t.stage === 'done')
    .sort((a, b) => (a.verifiedDay ?? '9999').localeCompare(b.verifiedDay ?? '9999'))
    .map(
      (t) =>
        `${t.verifiedDay ?? 'Undated'} · I verified: ${t.title}${t.live ? ' (marked live)' : ''}`
    )
  const choices = [...new Set([...milestones, ...skills.map((s) => `I practiced: ${s}`)])]
  const selected = choices.filter((line) => data.selected.includes(line))
  const stale = selected.length !== data.selected.length
  const draft = stale ? null : data.draft
  function prepare() {
    if (!selected.length || stale) {
      return
    }
    const lines = [
      data.before.trim() && `I started with: ${data.before.trim()}`,
      ...selected,
      data.next.trim() && `Next I want to: ${data.next.trim()}`
    ].filter(Boolean)
    set(story, { ...data, draft: lines.join('\n') })
  }
  return (
    <Collapsible
      title="Your Creation Story"
      description={`${milestones.length} verified · ${skills.length} skills practiced`}
    >
      <Stack gap="sm">
        <Text>
          Choose up to five moments to tell someone about. Dates come from your current board, not a
          complete history.
        </Text>
        {!choices.length ? (
          <Text>Finish a quest or verify your first feature to add a milestone.</Text>
        ) : (
          <>
            <Input
              label="What was hard before?"
              placeholder="I kept losing my study notes."
              value={data.before}
              maxLength={160}
              onChange={(v) => set(story, { ...data, before: v.slice(0, 160), draft: null })}
            />
            {choices.map((line) => (
              <Checkbox
                label={line}
                key={line}
                checked={selected.includes(line)}
                disabled={!selected.includes(line) && selected.length >= 5}
                onChange={(checked) =>
                  set(story, {
                    ...data,
                    selected: checked
                      ? [...selected, line].slice(0, 5)
                      : selected.filter((s) => s !== line),
                    draft: null
                  })
                }
              />
            ))}
            <Input
              label="What will you try next?"
              placeholder="See if a friend can find a card."
              value={data.next}
              maxLength={160}
              onChange={(v) => set(story, { ...data, next: v.slice(0, 160), draft: null })}
            />
            {stale ? (
              <Button size="sm" onPress={() => set(story, { ...data, selected, draft: null })}>
                Review changed milestones
              </Button>
            ) : (
              <Button size="sm" disabled={!selected.length} onPress={prepare}>
                Prepare my story
              </Button>
            )}
            {draft !== null && (
              <Textarea
                label="Story to review and copy"
                value={draft}
                rows={8}
                maxLength={1200}
                onChange={(v) => set(story, { ...data, draft: v.slice(0, 1200) })}
              />
            )}
          </>
        )}
        <Text muted size="xs">
          Review titles for private details. Edits are temporary. Nothing is sent or published.
        </Text>
        <Button size="sm" variant="outline" onPress={resetStory}>
          Clear story
        </Button>
      </Stack>
    </Collapsible>
  )
}
