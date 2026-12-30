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
  import { hotkey } from '@/lib/shortcuts'
  import { awaitedText, readAloud } from '@/lib/speech/tts'
  import Turtle from '@lucide/svelte/icons/turtle'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import { untrack } from 'svelte'
  import MixedAnswer from './MixedAnswer.svelte'
  import TileOrder from './TileOrder.svelte'
  import VoiceHelp from './VoiceHelp.svelte'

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
  const SLOW = 0.6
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
      <div class="flex gap-2">
        <button
          type="button"
          class={[
            'btn preset-tonal h-14 flex-1 rounded-full text-base',
            awaitedText.value !== null && 'animate-awaited',
          ]}
          {...hotkey('P')}
          onclick={() => hear()}
        >
          <Volume2 class="size-5" />
          Play
        </button>
        <button
          type="button"
          class="btn preset-tonal h-14 flex-1 rounded-full text-base"
          {...hotkey('L')}
          onclick={() => hear(SLOW)}
        >
          <Turtle class="size-5" />
          Slowly
        </button>
      </div>
      <details class="text-sm">
        <summary class="flex min-h-11 cursor-pointer items-center">
          Nothing to hear?
        </summary>
        <VoiceHelp />
      </details>
    {/if}
  {/snippet}
  {#snippet answer(isRight)}
    <MixedAnswer {question} {isRight} {words} {onRemove} />
  {/snippet}
</TileOrder>
