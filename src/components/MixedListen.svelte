<!-- Mixed practice: a sentence to hear and to build from its words. Created anew for each question. -->
<script lang="ts">
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    isAsHeard,
    mixedPieces,
    piecesOf,
    readingOf,
    type ListenQuestion,
  } from '@/lib/mixed-practice/round'
  import { readAloud } from '@/lib/speech/tts'
  import { untrack } from 'svelte'
  import HearSentence from './HearSentence.svelte'
  import MixedAnswer from './MixedAnswer.svelte'
  import TileOrder from './TileOrder.svelte'

  interface Props {
    question: ListenQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    onRemove: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext, onRemove }: Props =
    $props()

  const TITLE = 'Build what you hear'
  const groups = $derived(
    piecesOf(question.sentence).map((piece) => ({ ...piece, isMoved: true })),
  )
  const tiles = untrack(() => mixedPieces(question.sentence))
  const hear = (rate?: number) =>
    readAloud({ ...readingOf(question.sentence), rate })
</script>

<TileOrder
  label={TITLE}
  {groups}
  {tiles}
  isRightOrder={(placed) => isAsHeard(question.sentence, placed)}
  {nextLabel}
  {onAnswer}
  {onNext}
>
  {#snippet children(isRight)}
    <p class="heading">{TITLE}</p>
    {#if isRight === null}
      <HearSentence onHear={hear} />
    {/if}
  {/snippet}
  {#snippet answer(isRight)}
    <MixedAnswer {question} {isRight} {words} {onRemove} />
  {/snippet}
</TileOrder>
