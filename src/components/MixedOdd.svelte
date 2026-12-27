<!-- Mixed practice: a sentence with one absurd word to tap. Created anew for each question. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { textOf, withOdd, type OddQuestion } from '@/lib/mixed-practice/round'
  import { shortcutKey } from '@/lib/shortcuts'
  import GrammarPlain from './GrammarPlain.svelte'
  import MixedAnswer from './MixedAnswer.svelte'
  import NextButton from './NextButton.svelte'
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

  function handleKey(event: KeyboardEvent) {
    if (shortcutKey(event) !== ' ' || chosen === null) return
    event.preventDefault()
    onNext()
  }
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep label={TITLE}>
  <p class="heading">{TITLE}</p>
  <div class="flex flex-wrap items-center gap-2" lang="zh">
    {#each shown as word, index}
      {#if word.pinyin}
        {const isOdd = $derived(chosen !== null && word.text === odd)}
        <button
          type="button"
          class={[
            'flex min-h-12 min-w-11 items-center justify-center rounded-lg px-2 py-1.5 ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
            isOdd && 'bg-success-500/25 ring-success-400',
            chosen === index && !isOdd && 'bg-error-500/25 ring-error-400',
            !isOdd &&
              chosen !== index &&
              'bg-surface-500/10 ring-surface-300-700',
          ]}
          aria-label={word.text}
          aria-disabled={chosen !== null}
          onclick={() => choose(index)}
        >
          <GrammarPlain words={[word]} />
        </button>
      {:else}
        <span class="text-[1.5rem] leading-none opacity-70">{word.text}</span>
      {/if}
    {/each}
  </div>
  {#if chosen !== null}
    <MixedAnswer {question} {isRight} {words} {onRemove} />
  {/if}
  {#snippet actions()}
    <NextButton label={nextLabel} isShown={chosen !== null} onclick={onNext} />
  {/snippet}
</TrainingStep>
