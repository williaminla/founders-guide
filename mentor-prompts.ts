export const prompts = {
  mergeReview: {
    title: 'Ask for a merge review',
    request:
      'Review only. Do not merge, publish, approve, run commands or change anything. Which change and target branch are we reviewing? From the evidence already available, tell me what passed on the latest version, what failed, and what remains unknown. Include conflicts, required reviews and any missing checks. What should I do next?',
    check:
      'Look for the exact change, the branch it would join and results for the latest version. If evidence is missing, hold off.'
  },
  implementation: {
    title: 'Build just this step',
    request:
      'Check what is already underway. Describe the smallest change that would meet this goal, how I can try it and how to undo it. After I approve, build only that change, test it and show me the result. Don’t publish.',
    check:
      'Try the preview yourself with sample data. If it works, try leaving one field empty. Record both results here.'
  },
  waiting: {
    title: 'Understand the request before replying',
    request:
      'This is not approval. What decision do you need from me? What would change, who could be affected, and can we undo it?',
    check:
      'If the answer is unclear, leave the request pending. A request for permission is not the same as a question.'
  },
  resume: {
    title: 'Pick up where you left off',
    request:
      'What already works, what is unfinished, and what is the smallest next step? Show me how to check it.',
    check:
      'Look for one thing you can try now. If the reply only lists changes, ask what to click and what you should see.'
  },
  build: {
    title: 'Start with one small change',
    request:
      'Suggest the smallest useful version. Describe what someone would do and what they should see. Ask me one question if the goal is unclear.',
    check:
      'Can you picture the first thing a person would do? If not, ask for an example before building.'
  },
  design: {
    title: 'Find the first confusing step',
    request:
      'Where might a first-time user get stuck? Suggest one small improvement and a simple test.',
    check:
      'Watch someone try the task without hints. Where do they pause? That is the first place to improve.'
  },
  fix: {
    title: 'Recreate the problem first',
    request:
      'Help me reproduce the problem with pretend data. Separate what we know from guesses. Suggest one fix and how to check it.',
    check:
      'Try the same steps before and after the fix. If you cannot repeat the problem, the cause is still uncertain.'
  },
  review: {
    title: 'Try it like a customer',
    request:
      'What can I try in a preview? Give me one action, the expected result and one mistake to try with pretend data.',
    check: 'Compare what you saw with what you expected. A message saying “done” is not a test.'
  },
  plan: {
    title: 'Decide what comes first',
    request:
      'Compare two options, recommend one and explain what evidence would change your mind. What can I test before committing?',
    check: 'Look for the tradeoff. What would you give up by choosing that option?'
  },
  learn: {
    title: 'Learn from this project',
    request:
      'Explain one step using this project. Show me where to click, what should happen and why. Explain unfamiliar words.',
    check:
      'Try describing the result in your own words. If you get stuck, ask for a smaller example.'
  }
}
export type Goal = keyof typeof prompts
export type Answer =
  | Goal
  | 'find'
  | 'where'
  | 'newChat'
  | 'next'
  | 'private'
  | 'terms'
  | 'merge'
  | 'retest'

export function match(value: string): Answer {
  const q = value
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
  if (
    /\b(?:what (?:is|are)|whats|explain|difference between) (?:an? |the )?(?:bots?|agents?)\b/.test(
      q
    )
  ) {
    return 'terms'
  }
  if (
    /\b(?:new|fresh|start|launch|open)\b.*\b(?:codex|claude|gemini|chat|session|terminal)\b/.test(
      q
    ) &&
    !/\b(reopen|resume|existing|previous|last|old)\b/.test(q)
  ) {
    return 'newChat'
  }
  if (
    /\b(where|find|locate|resume|reopen|which|what)\b.*\b(chats?|conversation|thread|group|discuss(?:ed)?|talk(?:ed)?)\b/.test(
      q
    )
  ) {
    return 'find'
  }
  if (/\b(where am i|which workspace|what project am i in)\b/.test(q)) {
    return 'where'
  }
  if (
    /\b(?:(?:ready|safe|ok(?:ay)?|time) (?:for (?:a |the )?merge|to merge)|(?:can|could|should|may|do) (?:i|we|you) merge|merge (?:readiness|check|status)|(?:pr|pull request) ready|ready for (?:the )?main)\b/.test(
      q
    ) &&
    !/\bmerge (?:two |the |my |these |our )?(?:accounts?|contacts?|records?|documents?|lists?|cells?|files?|pdfs?)\b/.test(
      q
    )
  ) {
    return 'merge'
  }
  if (
    /\b(?:re-?test|test (?:it |this )?again|(?:did|does) (?:the |that |this |my |our )?fix (?:actually |really )?work|is (?:it|this|that) (?:really |actually )?fixed|(?:check|test|verify|try) (?:the |that |this |my |our )?fix)\b/.test(
      q
    )
  ) {
    return 'retest'
  }
  if (
    /\b(?:tests?|checks?) (?:has |have |is |are )?(?:failed|failing|didnt pass)|\bfailed (?:the |a )?(?:tests?|checks?)\b/.test(
      q
    )
  ) {
    return 'fix'
  }
  if (
    /\b(mentor|teach me as we build|walk me through it|what (should (we|i) (do|build)|is|do i do|do we do) next|whats next|what next|waiting|needs? me|needs? my attention|status|blocked|what(?:s| is) (?:happening|going on)|what (?:are|is) (?:my |our )?(?:agents?|codex|claude|orca) doing|(?:most productive|best) next step)\b/.test(
      q
    )
  ) {
    return 'next'
  }
  if (/\b(teach|explain|learn|tutorial|practice|how (do i|to) use orca)\b/.test(q)) {
    return 'learn'
  }
  if (/\b(bug|fix|crash|debug|broken|error|doesnt work|isnt working|wont open)\b/.test(q)) {
    return 'fix'
  }
  if (/\b(review|test|verify|publish|ship|launch|check the result)\b/.test(q)) {
    return 'review'
  }
  if (
    /\b(design|layout|style|look|colou?rs?|easier|simplify|simpler|accessible|usability|non[- ]?technical|beginners?|first[- ]time|ui|ux)\b/.test(
      q
    )
  ) {
    return 'design'
  }
  if (/\b(should|plan|brainstorm|prioriti[sz]e|decide|ideas?)\b/.test(q)) {
    return 'plan'
  }
  if (/\b(keep|continue|continuing|resume|pick up|left off|catch me up|progress)\b/.test(q)) {
    return 'resume'
  }
  if (
    /\b(chat|thread|conversation|group|bot|bots)\b/.test(q) &&
    !/\b(create|make|build|improve|add)\b/.test(q)
  ) {
    return 'find'
  }
  return 'build'
}

export function chatLabels(
  question: string,
  reports: { slot?: number; name: string }[],
  names: Record<number, string>
) {
  const words = (s: string) =>
    ` ${s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()} `
  return reports.flatMap(({ slot, name }) => {
    const label = slot && names[slot]?.trim()
    return label && words(label).trim().length >= 3 && words(question).includes(words(label))
      ? [{ slot, name, label }]
      : []
  })
}
