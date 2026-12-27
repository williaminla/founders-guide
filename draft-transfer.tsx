import { Box, Button, Collapsible, Heading, Stack, Text, Textarea } from 'orca'

export const sensitive =
  /\b(?:sk-|ghp_|github_pat_|bearer\s|[a-z]:[\\/]|(?:password|token|api[_ -]?key)\s*[:=])|(?:^|\s)(?:~?\/|\\\\)\S+/i

export function ChatStart() {
  return (
    <Stack gap="xs">
      <Text>Open your project. Choose New Tab (+), then the menu next to Codex → Launch chat.</Text>
      <Text>
        Don’t see it? Under Settings → Chat UI, choose Chat instead of CLI. Start a new chat. Look
        for a message box, not a terminal.
      </Text>
    </Stack>
  )
}

type Props = {
  text: string
  label?: string
  locked: boolean
  lock: (value: boolean) => void
  edit: (value: string) => void
}

export function DraftTransfer({
  text,
  label = 'Message for your chat',
  locked,
  lock,
  edit
}: Props) {
  const unsafe = sensitive.test(text)
  return (
    <Stack gap="sm">
      {locked ? (
        <Box background="muted" padding="sm" radius="md" gap="xs">
          <Text weight="medium">1. Check your project chat is open.</Text>
          <Text>2. Click inside the draft. Select all the text (Ctrl+A or ⌘A on Mac).</Text>
          <Text>
            3. Drag the highlighted words into the empty chat box. Never drop into a terminal.
          </Text>
          <Text>Check the words, line breaks and permissions before you press Send.</Text>
        </Box>
      ) : (
        <Text>Edit this message first. Nothing has been sent.</Text>
      )}
      <Textarea
        key={locked ? 'locked' : 'edit'}
        label={label}
        rows={Math.min(10, Math.max(5, Math.ceil(text.length / 34) + 1))}
        value={text}
        maxLength={1200}
        onChange={locked ? undefined : edit}
      />
      {unsafe && <Text tone="warning">Remove private details before sharing.</Text>}
      {locked ? (
        <>
          <Button size="sm" variant="outline" onPress={() => lock(false)}>
            Edit draft
          </Button>
          <Collapsible title="Can’t drag?">
            <Text>
              Try selecting all the text and using Copy, then Paste in the empty chat box. I can’t
              see where it landed. Check before sending.
            </Text>
          </Collapsible>
        </>
      ) : (
        <Button disabled={unsafe || !text.trim()} onPress={() => lock(true)}>
          Get ready to drag
        </Button>
      )}
      <Collapsible title="I don’t have a chat yet">
        <ChatStart />
      </Collapsible>
    </Stack>
  )
}

export type RetestMessage =
  | { kind: 'observation'; text: string }
  | { kind: 'draft'; text: string; locked: boolean }

export function RetestUpdate({
  check,
  result,
  message,
  change
}: {
  check: 'main' | 'mistake'
  result: 'same' | 'different'
  message?: RetestMessage
  change: (value?: RetestMessage) => void
}) {
  if (message?.kind === 'draft') {
    return (
      <Stack gap="sm">
        <DraftTransfer
          label="Retest update for your chat"
          text={message.text}
          locked={message.locked}
          lock={(locked) => change({ ...message, locked })}
          edit={(text) => change({ ...message, text: text.slice(0, 1200) })}
        />
        <Button size="sm" variant="ghost" onPress={() => change()}>
          Discard update
        </Button>
      </Stack>
    )
  }
  const observation = message?.text ?? ''
  const unsafe = sensitive.test(observation)
  const main = check === 'main'
  function prepare() {
    const test = main ? 'I tried the main steps again' : 'I tested how the app handles a mistake'
    const comparison = result === 'same' ? 'the same problem' : 'a different problem'
    change({
      kind: 'draft',
      locked: false,
      text: [
        `${test} and saw ${comparison}.`,
        observation.trim(),
        'What might explain this? Suggest one next step and how to test it. Wait for my approval before making changes.'
      ].join('\n\n')
    })
  }
  return (
    <Stack gap="sm">
      <Text weight="semibold" tone="warning">
        {result === 'same' ? 'The problem is still there' : 'Something else went wrong'}
      </Text>
      <Text>
        {main
          ? 'Describe what you tried and what happened instead.'
          : 'Describe the mistake you tried and how the app responded.'}
      </Text>
      <Textarea
        label="What did you see this time?"
        rows={3}
        maxLength={240}
        value={observation}
        placeholder={
          main
            ? 'I tapped Save, but my changes disappeared when I reopened the page.'
            : 'I left the email blank. The page froze instead of showing a warning.'
        }
        onChange={(value) => change({ kind: 'observation', text: value.slice(0, 240) })}
      />
      {unsafe && <Text tone="warning">Remove private details before preparing an update.</Text>}
      <Text size="xs" muted>
        Use sample details only. Your earlier report stays separate. Switching tasks clears this
        update.
      </Text>
      <Button size="sm" disabled={unsafe || !observation.trim()} onPress={prepare}>
        Draft a chat update
      </Button>
    </Stack>
  )
}

export function ChatFind({
  matches,
  resume
}: {
  matches: { slot?: number; name: string; label: string }[]
  resume: () => void
}) {
  return (
    <Stack gap="sm">
      <Heading level={2}>Return to your project chat</Heading>
      {matches.length ? (
        <>
          <Text>Matches your chat labels</Text>
          {matches.slice(0, 5).map((a) => (
            <Text key={a.slot}>
              {a.name} · Chat {a.slot} · {a.label}
            </Text>
          ))}
          <Text>
            Compare your labels with the open tabs. These numbers aren’t Orca tab numbers.
          </Text>
        </>
      ) : (
        <>
          <Text>
            If you see the earlier messages, you’re already there. Otherwise, open your project and
            check its chat tabs or Agent Session History.
          </Text>
          <Text muted>
            I can’t search or open chats. For the example team, look under Bots → Founder’s Guide
            Team. Your group may have another name.
          </Text>
        </>
      )}
      <Button size="sm" variant="outline" onPress={resume}>
        Help me pick up the work
      </Button>
    </Stack>
  )
}
