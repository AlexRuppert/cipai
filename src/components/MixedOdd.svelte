<!-- Mixed practice: a sentence with one absurd word to tap. Created anew for each question. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { textOf, withOdd, type OddQuestion } from '@/lib/mixed-practice/round'
  import { answerKeys } from '@/lib/shortcuts'
  import AnswerOption from './AnswerOption.svelte'
  import GrammarPlain from './GrammarPlain.svelte'
  import MainButton from './MainButton.svelte'
  import MixedAnswer from './MixedAnswer.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: OddQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    onRemove: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext, onRemove }: Props =
    $props()

  const TITLE = 'Which word does not belong?'
  const odd = $derived(textOf(question.odd))
  let chosen = $state<number | null>(null)
  const shown = $derived(withOdd(question))
  const isRight = $derived(chosen !== null && shown[chosen]?.text === odd)
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  function choose(index: number) {
    if (chosen !== null || isDoubleTap()) return
    chosen = index
    onAnswer(isRight)
  }

  /** The words among the punctuation. */
  const choices = $derived(
    shown.flatMap(({ pinyin }, index) => (pinyin ? [index] : [])),
  )
  const handleKey = answerKeys(
    () => chosen !== null && onNext(),
    (index) => {
      const choice = choices[index]
      if (choice !== undefined) choose(choice)
    },
  )
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep label={TITLE}>
  <p class="heading">{TITLE}</p>
  <div class="flex flex-wrap items-center gap-2" lang="zh">
    {#each shown as word, index}
      {#if word.pinyin}
        {const isOdd = $derived(chosen !== null && word.text === odd)}
        <AnswerOption
          class="min-h-12 min-w-11 justify-center px-2 py-1.5"
          state={isOdd ? 'right' : chosen === index ? 'wrong' : null}
          label={word.text}
          isOver={chosen !== null}
          isSmall
          onclick={() => choose(index)}
        >
          <GrammarPlain words={[word]} />
        </AnswerOption>
      {:else}
        <span class="text-[1.5rem] leading-none opacity-70">{word.text}</span>
      {/if}
    {/each}
  </div>
  {#if chosen !== null}
    <MixedAnswer {question} {isRight} {words} {onRemove} />
  {/if}
  {#snippet actions()}
    <MainButton isShown={chosen !== null} onclick={onNext}>
      {nextLabel}
    </MainButton>
  {/snippet}
</TrainingStep>
