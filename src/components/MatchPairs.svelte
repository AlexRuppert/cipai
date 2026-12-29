<!-- The new words of a round and their meanings, to be matched by tapping one of each. -->
<script lang="ts">
  import { meaningOf } from '@/lib/flashcard/introduction'
  import {
    EMPTY_MATCHING,
    tapPair,
    type Side,
  } from '@/lib/flashcard/match-pairs'
  import type { ReviewItem } from '@/lib/flashcard/review'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { answerKeys } from '@/lib/shortcuts'
  import { getVoicePlace } from '@/lib/speech/place'
  import { readAloud } from '@/lib/speech/tts'
  import { shuffle } from '@/lib/training/certainty'
  import { withCorrections } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import { rememberChoice } from '@/stores/mix-ups'
  import AnswerOption, { type AnswerState } from './AnswerOption.svelte'
  import MainButton from './MainButton.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    items: ReviewItem[]
    onNext: () => void
  }
  let { items, onNext }: Props = $props()
  const place = getVoicePlace('words')

  // svelte-ignore state_referenced_locally -- one component per step
  const words = items.map(({ flashcard }) => ({
    id: flashcard.id,
    phrase: withExplanation(withCorrections(flashcard.phrase)),
  }))
  const columns: Record<Side, typeof words> = {
    word: shuffle(words),
    meaning: shuffle(words),
  }
  let matching = $state.raw(EMPTY_MATCHING)
  const isDone = $derived(matching.found.length === words.length)
  /** The second tap on "Next" lands here when this appears. */
  const isDoubleTap = createDoubleTapGuard()
  let hasStarted = false

  function stateOf(side: Side, id: number): AnswerState {
    if (matching.found.includes(id)) return 'right'
    if (matching.missed?.[side] === id) return 'wrong'
    return matching.chosen[side] === id ? 'chosen' : null
  }

  function tap(side: Side, id: number) {
    if (!hasStarted && isDoubleTap()) return
    hasStarted = true
    const { found } = matching
    matching = tapPair(matching, side, id)
    const textOf = (id: number) =>
      words.find((word) => word.id === id)!.phrase.charText
    const offered = words
      .filter((word) => !found.includes(word.id))
      .map(({ phrase }) => phrase.charText)
    const { missed } = matching
    if (missed)
      rememberChoice({
        asked: textOf(missed.word),
        chosen: textOf(missed.meaning),
        offered,
      })
    if (matching.found.length === found.length) return
    rememberChoice({ asked: textOf(id), chosen: textOf(id), offered })
    const { pinyinText } = words.find((word) => word.id === id)!.phrase
    readAloud({ text: textOf(id), pinyin: pinyinText, place })
  }

  /** The digits choose a word first, and then its meaning. */
  const handleKey = answerKeys(
    () => {
      if (isDone) onNext()
    },
    (index) => {
      const side = matching.chosen.word === undefined ? 'word' : 'meaning'
      const word = columns[side][index]
      if (word) tap(side, word.id)
    },
  )
</script>

<svelte:window onkeydown={handleKey} />

{#snippet column(side: Side, name: string)}
  <div
    class="grid auto-rows-fr grid-cols-[minmax(0,1fr)] gap-2"
    role="group"
    aria-label={name}
  >
    {#each columns[side] as { id, phrase } (id)}
      {const isFound = $derived(matching.found.includes(id))}
      <AnswerOption
        class={[
          'min-h-14 justify-center px-7 py-1.5',
          side === 'word' ? 'text-2xl' : 'text-sm',
        ]}
        state={stateOf(side, id)}
        isPressed={matching.chosen[side] === id}
        isOver={isFound}
        onclick={() => tap(side, id)}
      >
        {#if side === 'word'}
          <span lang="zh">{phrase.charText}</span>
        {:else}
          <span class="line-clamp-2">
            {meaningOf(phrase)}
          </span>
        {/if}
      </AnswerOption>
    {/each}
  </div>
{/snippet}

<TrainingStep label="Match the pairs">
  <p class="text-center text-sm opacity-70" role="status">
    {isDone ? 'All pairs found' : 'Tap a word and its meaning.'}
  </p>
  {#snippet actions()}
    <div class="grid w-full max-w-sm grid-cols-[2fr_3fr] gap-2">
      {@render column('word', 'Words')}
      {@render column('meaning', 'Meanings')}
    </div>
    <MainButton isShown={isDone} onclick={onNext}>Next</MainButton>
  {/snippet}
</TrainingStep>
