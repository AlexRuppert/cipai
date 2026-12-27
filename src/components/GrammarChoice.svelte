<!-- A sentence with a gap, or two sentences of which one is wrong. Created anew for each question. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { joinWords, readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import type { GapQuestion, PickQuestion } from '@/lib/grammar/practice'
  import { shortcutKey } from '@/lib/shortcuts'
  import AnswerOptions from './AnswerOptions.svelte'
  import GapSentence from './GapSentence.svelte'
  import GrammarAnswer from './GrammarAnswer.svelte'
  import NextButton from './NextButton.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: GapQuestion | PickQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    /** Only for a sentence that AI wrote for the user. */
    onRemove?: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext, onRemove }: Props =
    $props()

  const isGap = $derived(question.kind === 'gap')
  const options = $derived(
    question.kind === 'gap'
      ? question.options.map((word) => [word])
      : question.options.map(readWords),
  )
  const right = $derived(
    question.kind === 'gap'
      ? question.right
      : joinWords(readWords(question.marked)),
  )
  let chosen = $state<string | null>(null)
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  function choose(option: string) {
    if (chosen || isDoubleTap()) return
    chosen = option
    onAnswer(option === right)
  }

  function handleKey(event: KeyboardEvent) {
    const key = shortcutKey(event)
    if (key === ' ') {
      event.preventDefault()
      if (chosen) onNext()
      return
    }
    const option = options[Number(key) - 1]
    if (option) choose(joinWords(option))
  }
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep
  label={isGap ? 'Which word is missing?' : 'Which sentence is right?'}
>
  <p class="heading">
    {isGap ? 'Which word is missing?' : 'Which sentence is right?'}
  </p>
  <p class="text-lg">{question.en}</p>
  {#if question.kind === 'gap' && !chosen}
    <GapSentence groups={question.groups} gap={question.gap} />
  {/if}
  {#if chosen}
    <GrammarAnswer {question} isRight={chosen === right} {words} {onRemove} />
  {/if}
  {#snippet actions()}
    <AnswerOptions
      {options}
      {right}
      isDone={!!chosen}
      wrong={chosen && chosen !== right ? [chosen] : []}
      areWords={isGap}
      onChoose={choose}
    />
    <NextButton label={nextLabel} isShown={!!chosen} onclick={onNext} />
  {/snippet}
</TrainingStep>
