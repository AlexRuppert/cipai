<!-- Mixed practice: a story with a question. The sentence that proves the answer is tapped. Created anew for each question. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { joinWords, readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import type { MysteryQuestion } from '@/lib/mixed-practice/round'
  import { answerKeys } from '@/lib/shortcuts'
  import GrammarPlain from './GrammarPlain.svelte'
  import MainButton from './MainButton.svelte'
  import MixedAnswer from './MixedAnswer.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: MysteryQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    onRemove: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext, onRemove }: Props =
    $props()

  const TITLE = 'Which sentence tells you the answer?'
  let chosen = $state<number | null>(null)
  const sentences = $derived(question.story.map(({ zh }) => readWords(zh)))
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  function choose(index: number) {
    if (chosen !== null || isDoubleTap()) return
    chosen = index
    onAnswer(index === question.proof)
  }

  const handleKey = answerKeys(
    () => chosen !== null && onNext(),
    (index) => {
      if (sentences[index]) choose(index)
    },
  )
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep label={TITLE}>
  <p class="heading">{TITLE}</p>
  {#if chosen === null}
    <GrammarPlain words={readWords(question.ask.zh)} />
    <ol class="grid grid-cols-[minmax(0,1fr)] gap-2">
      {#each sentences as sentence, index}
        <li>
          <button
            type="button"
            class="flex min-h-12 w-full items-center rounded-lg bg-surface-500/10 px-3.5 py-2 text-left ring-1 ring-surface-300-700 ring-inset"
            aria-label={joinWords(sentence)}
            onclick={() => choose(index)}
          >
            <GrammarPlain words={sentence} />
          </button>
        </li>
      {/each}
    </ol>
  {:else}
    <MixedAnswer
      {question}
      isRight={chosen === question.proof}
      {words}
      {onRemove}
    />
  {/if}
  {#snippet actions()}
    <MainButton isShown={chosen !== null} onclick={onNext}>
      {nextLabel}
    </MainButton>
  {/snippet}
</TrainingStep>
