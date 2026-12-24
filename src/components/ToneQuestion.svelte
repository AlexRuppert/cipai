<!-- One word to hear. Created anew for each word. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { takeFocus } from '@/lib/focus'
  import { readAloud } from '@/lib/speech/tts'
  import {
    explainChange,
    heardTones,
    TONE_NAMES,
    type Tone,
  } from '@/lib/tones/tones'
  import { findExample, toSound } from '@/lib/tones/training'
  import type { TonesDto } from '@/server/api/tones/tones.schema'
  import { Turtle, Volume2 } from '@lucide/svelte'
  import TextDisplay from './TextDisplay.svelte'
  import ToneChoice from './ToneChoice.svelte'
  import ToneContour from './ToneContour.svelte'

  interface Props {
    word: TonesDto.Word
    /** All words, to find one that sounds like a wrong answer. */
    words: TonesDto.Word[]
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }

  let { word, words, nextLabel, onAnswer, onNext }: Props = $props()

  const SLOW = 0.6
  const right = $derived(heardTones(word) ?? [])
  const isPair = $derived(right.length === 2)

  let chosen = $state<(Tone | null)[]>([null, null])
  const answer = $derived(
    chosen.slice(0, right.length).filter((tone) => tone !== null),
  )
  const isAnswered = $derived(answer.length === right.length)
  const isRight = $derived(toSound(answer) === toSound(right))
  const change = $derived(explainChange(word))
  const example = $derived(
    isAnswered && !isRight
      ? findExample(toSound(answer), word, words)
      : undefined,
  )
  /** Only right after the word appeared; two syllables may be tapped quickly. */
  const isDoubleTap = createDoubleTapGuard()
  let isReady = false

  function choose(index: number, tone: Tone) {
    // the second tap on "Next" lands here when the next word appears
    if (isAnswered || (!isReady && isDoubleTap())) return
    isReady = true
    chosen[index] = tone
    if (isAnswered) onAnswer(isRight)
  }

  const nameOf = (tones: Tone[]) =>
    tones.length === 1
      ? TONE_NAMES[tones[0]!].toLowerCase()
      : tones.map((tone) => (tone === 5 ? 'neutral' : tone)).join(' – ')
</script>

{#snippet hearButton(label: string, isSmall: boolean, onHear: () => void)}
  {const Icon = $derived(isSmall ? Turtle : Volume2)}
  <button
    type="button"
    class={[
      'btn rounded-full p-0',
      isSmall ? 'preset-tonal size-12' : 'preset-tonal-secondary size-20',
    ]}
    aria-label={label}
    title={label}
    onclick={onHear}
  >
    <Icon class={isSmall ? 'size-5' : 'size-9'} />
  </button>
{/snippet}

<div
  class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-4 outline-none"
  role="group"
  aria-label="Which tones do you hear?"
  tabindex="-1"
  {@attach takeFocus}
>
  <div class="flex items-center justify-center gap-4">
    <!-- keeps the large button in the middle -->
    <span class="size-12"></span>
    {@render hearButton('Hear it again', false, () => readAloud(word.charText))}
    {@render hearButton('Hear it slowly', true, () =>
      readAloud(word.charText, null, SLOW),
    )}
  </div>

  {#each right as tone, index (index)}
    <ToneChoice
      label={isPair
        ? ['First syllable', 'Second syllable'][index]!
        : 'One syllable'}
      tones={index === 0 ? [1, 2, 3, 4] : [1, 2, 3, 4, 5]}
      chosen={chosen[index] ?? null}
      right={isAnswered ? tone : null}
      onChoose={(choice) => choose(index, choice)}
    />
  {/each}

  <div class="grid gap-4">
    {#if isAnswered}
      <section
        class="animate-rise-in grid gap-2 rounded-lg bg-surface-500/10 p-4"
      >
        <h2 class="font-medium outline-none" tabindex="-1" {@attach takeFocus}>
          {#if isRight}
            Right: {nameOf(right)}
          {:else}
            It was {nameOf(right)}, you chose {nameOf(answer)}
          {/if}
        </h2>
        <div class="flex items-center gap-4">
          <TextDisplay
            class="cursor-pointer text-3xl"
            charText={word.charText}
            pinyinText={word.pinyinText}
            characterViewOptions={{ showColor: true, showPinyin: true }}
          />
          <ToneContour tones={right} class="h-12 shrink-0" />
        </div>
        <p class="line-clamp-2 text-sm opacity-80">
          {word.definitions.join(' / ')}
        </p>
        {#if change}
          <p class="text-sm">{change}</p>
        {/if}
        {#if example}
          <button
            type="button"
            class="btn preset-tonal h-auto min-h-11 justify-start gap-3 whitespace-normal text-left text-sm"
            onclick={() => readAloud(example.charText)}
          >
            <Volume2 class="size-4 shrink-0" />
            <span>
              Compare: {nameOf(answer)} sounds like {example.charText}
              {convertPinyinToToneMarks(example.pinyinText)}
            </span>
          </button>
        {:else if toSound(answer) === '3-3' && !change}
          <p class="text-sm opacity-80">
            Two third tones in a row are never spoken: the first one becomes a
            second tone.
          </p>
        {/if}
      </section>
      <button
        type="button"
        class="btn preset-filled-primary-500 sticky bottom-3 h-12 rounded-full shadow-lg"
        onclick={onNext}
      >
        {nextLabel}
      </button>
    {/if}
  </div>
</div>
