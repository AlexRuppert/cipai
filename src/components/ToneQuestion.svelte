<!-- One word to hear. Created anew for each word. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { dialHeight } from '@/lib/dial'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { readAloud } from '@/lib/speech/tts'
  import type { Syllable } from '@/lib/tones/answers'
  import {
    explainChange,
    heardTones,
    type Tone,
    type TonedWord,
  } from '@/lib/tones/tones'
  import { answerKeys } from '@/lib/shortcuts'
  import {
    compareWith,
    isBeginner,
    nameOfSound,
    toSound,
    type Sound,
    type Sounds,
  } from '@/lib/tones/training'
  import type { TonesDto } from '@/server/api/tones/tones.schema'
  import { toneProgress } from '@/stores/tones'
  import { userSettings } from '@/stores/user-settings'
  import Turtle from '@lucide/svelte/icons/turtle'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import { MediaQuery } from 'svelte/reactivity'
  import AnswerBox from './AnswerBox.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import ToneContour from './ToneContour.svelte'
  import ToneDial from './ToneDial.svelte'
  import TonePanels from './TonePanels.svelte'
  import TrainingStep from './TrainingStep.svelte'
  import VoiceHelp from './VoiceHelp.svelte'

  interface Props {
    word: TonesDto.Word
    /** All words, to find one that sounds like a wrong answer. */
    words: TonesDto.Word[]
    /** For a wrong answer that is no word. */
    sounds: Sounds
    /** Why it is asked. Shown with the answer, which it could give away. */
    reason: string
    nextLabel: string
    onAnswer: (isRight: boolean, chosen: Sound) => void
    onNext: () => void
  }

  let { word, words, sounds, reason, nextLabel, onAnswer, onNext }: Props =
    $props()

  const SLOW = 0.6
  /** Tailwind's `md`, as for the ratings of a review. */
  const isWide = new MediaQuery('width >= 48rem')
  const right = $derived(heardTones(word) ?? [])
  const isPair = $derived(right.length === 2)

  let chosen = $state<(Tone | null)[]>([null, null])
  const answer = $derived(
    chosen.slice(0, right.length).filter((tone) => tone !== null),
  )
  const isAnswered = $derived(answer.length === right.length)
  const isRight = $derived(toSound(answer) === toSound(right))
  const syllables = $derived(
    right.map((tone, index): Syllable => ({
      label: isPair
        ? ['First syllable', 'Second syllable'][index]!
        : 'One syllable',
      tones: index === 0 ? [1, 2, 3, 4] : [1, 2, 3, 4, 5],
      chosen: chosen[index] ?? null,
      right: isAnswered ? tone : null,
    })),
  )
  const isLeftOut = $derived(
    toneProgress.hear.training.leftOut.includes(toSound(right)),
  )
  const needsHelp = $derived(isBeginner(toneProgress.hear.training))
  const change = $derived(explainChange(word))
  const example = $derived(
    isAnswered && !isRight
      ? compareWith(toSound(answer), word, words, sounds)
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
    if (isAnswered) onAnswer(isRight, toSound(answer))
  }

  const hear = (rate?: number) =>
    readAloud({ text: word.charText, place: 'tones', rate })

  const handleKey = answerKeys(
    () => (isAnswered ? onNext() : hear()),
    (digit) => {
      const index = syllables.findIndex((syllable) => syllable.chosen === null)
      const tone = syllables[index]?.tones.find((t) => t === digit + 1)
      if (tone) choose(index, tone)
    },
  )

  /** Inside a sentence. */
  const nameOf = (tones: Tone[]) => nameOfSound(toSound(tones)).toLowerCase()
</script>

<svelte:window onkeydown={handleKey} />

{#snippet compareButton(
  label: string,
  heard: TonedWord,
  tones: Tone[],
  isMadeUp = false,
)}
  <button
    type="button"
    class="btn preset-tonal flex h-auto min-h-14 min-w-0 flex-col gap-0.5 rounded-lg px-2 py-2 text-sm whitespace-normal"
    onclick={() => readAloud({ text: heard.charText, place: 'tones' })}
  >
    <span class="flex items-center gap-1.5">
      <Volume2 class="size-4 shrink-0" />
      {label}: {nameOf(tones)}
    </span>
    <span>
      {#if !isMadeUp}<span lang="zh">{heard.charText}</span>{/if}
      {convertPinyinToToneMarks(heard.pinyinText)}
    </span>
  </button>
{/snippet}

<TrainingStep label="Which tones do you hear?">
  {#if !isAnswered}
    <p class="pt-4 text-center opacity-80">
      {isPair ? 'Which tones do you hear?' : 'Which tone do you hear?'}
    </p>
    {#if needsHelp && isPair && !isWide.current}
      <p class="text-center text-sm opacity-70">
        {userSettings.value.leftHanded
          ? 'Inner ring: first syllable. Outer ring: second.'
          : 'Outer ring: first syllable. Inner ring: second.'}
      </p>
    {/if}
    {#if needsHelp}
      <details class="text-sm">
        <summary
          class="flex min-h-11 cursor-pointer items-center justify-center opacity-70"
        >
          Nothing to hear?
        </summary>
        <VoiceHelp />
      </details>
    {/if}
  {:else}
    <AnswerBox
      {isRight}
      note={isRight
        ? nameOf(right)
        : `It was ${nameOf(right)}, you chose ${nameOf(answer)}`}
    >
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
        <!-- side by side, to go back and forth between them -->
        <div class="grid grid-cols-2 gap-2" role="group" aria-label="Compare">
          {@render compareButton('Right', word, right)}
          {@render compareButton(
            'You chose',
            example,
            answer,
            example.isMadeUp,
          )}
        </div>
        {#if example.isMadeUp}
          <p class="text-sm opacity-80">
            {convertPinyinToToneMarks(example.pinyinText)}
            {example.isWritten
              ? 'is rare or read in several ways, so you hear only its syllables.'
              : 'does not exist as a word. You hear what it would sound like.'}
          </p>
        {/if}
      {:else if toSound(answer) === '3-3' && !change}
        <p class="text-sm opacity-80">
          Two third tones in a row are never spoken: the first one becomes a
          second tone.
        </p>
      {/if}
      <div class="-mb-2 flex items-center justify-between gap-3 text-sm">
        <p class="text-surface-300">
          {isLeftOut ? 'Will not be asked again' : `Why: ${reason}`}
        </p>
        <button
          type="button"
          class="h-11 min-w-11 shrink-0 text-right text-primary-300"
          onclick={() => toneProgress.hear.switchLeftOut(toSound(right))}
        >
          {isLeftOut ? 'Undo' : 'Do not ask again'}
        </button>
      </div>
    </AnswerBox>
  {/if}
  {#snippet actions()}
    <!-- on phones in the free corner beside the dial; a test in dial.test.ts checks that they fit -->
    <div
      class={[
        'flex items-center gap-2',
        !isWide.current && 'absolute top-1',
        !isWide.current &&
          (userSettings.value.leftHanded
            ? 'right-1 flex-row-reverse'
            : 'left-1'),
      ]}
    >
      <button
        type="button"
        class="btn-icon preset-tonal-secondary size-14 rounded-full"
        aria-label="Hear it again"
        title="Hear it again"
        onclick={() => hear()}
      >
        <Volume2 class="size-7" />
      </button>
      <button
        type="button"
        class="btn-icon preset-tonal size-12 rounded-full"
        aria-label="Hear it slowly"
        title="Hear it slowly"
        onclick={() => hear(SLOW)}
      >
        <Turtle class="size-5" />
      </button>
    </div>
    {const answers = $derived({
      syllables,
      isAnswered,
      nextLabel,
      onChoose: choose,
      onNext,
    })}
    {#if isWide.current}
      <TonePanels {...answers} />
    {:else}
      <!-- the room for the dial, which lies in the corner, without the space below all buttons -->
      <div
        class="-mb-5 shrink-0"
        style:height="{dialHeight(syllables.length)}px"
      ></div>
      <ToneDial {...answers} isLeft={userSettings.value.leftHanded} />
    {/if}
  {/snippet}
</TrainingStep>
