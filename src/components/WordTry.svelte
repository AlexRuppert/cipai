<!-- A small question about a new word, before it is rated for the first time. Created anew for each question. -->
<script lang="ts">
  import { splitAtGap } from '@/lib/characters/training'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { meaningOf, type Try } from '@/lib/flashcard/introduction'
  import type { ReviewItem } from '@/lib/flashcard/review'
  import { scrollToShow, takeFocus } from '@/lib/focus'
  import { shortcutKey } from '@/lib/shortcuts'
  import { readAloud } from '@/lib/speech/tts'
  import { explainChange, spokenTones } from '@/lib/tones/tones'
  import { shuffle } from '@/lib/training/certainty'
  import { withCorrections } from '@/stores/corrections'
  import Check from '@lucide/svelte/icons/check'
  import X from '@lucide/svelte/icons/x'
  import EntryButton from './EntryButton.svelte'
  import NextButton from './NextButton.svelte'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import ToneContour from './ToneContour.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    item: ReviewItem
    question: Try
    isDisabled?: boolean
    onNext: (isRight: boolean) => void
  }
  let { item, question, isDisabled = false, onNext }: Props = $props()

  const phrase = $derived(withCorrections(item.flashcard.phrase))
  // svelte-ignore state_referenced_locally -- one component per question
  const right = question.kind === 'build' ? question.parts : [question.right]
  // svelte-ignore state_referenced_locally
  const options = shuffle([...right, ...question.wrong])
  let chosen = $state.raw<string[]>([])
  /** The last choice is the answer, so that nothing has to be confirmed. */
  const isDone = $derived(chosen.length === right.length)
  const isRight = $derived(isDone && chosen.every((c) => right.includes(c)))
  const isAboutShape = $derived(
    question.kind === 'build' || question.kind === 'find',
  )
  const tones = $derived(spokenTones(phrase))
  const meaning = $derived(meaningOf(phrase.definitions ?? []))
  const change = $derived(explainChange(phrase))
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  const TITLES: Record<Try['kind'], string> = {
    meaning: 'What does it mean?',
    build: 'Which parts make the missing character?',
    find: 'Which character is missing?',
    tones: 'Which tones does it have?',
  }
  const play = () => readAloud(phrase.charText, phrase.pinyinText)
  // Safari may ignore this until the first tap; the button always works
  // svelte-ignore state_referenced_locally
  if (question.kind === 'meaning') play()

  function choose(option: string) {
    if (isDone) return
    if (chosen.includes(option)) {
      chosen = chosen.filter((c) => c !== option)
      return
    }
    // several parts are chosen quickly one after the other
    if (!chosen.length && isDoubleTap()) return
    chosen = [...chosen, option]
    if (isDone && question.kind !== 'meaning') play()
  }

  function goOn() {
    if (isDone && !isDisabled) onNext(isRight)
  }

  function handleKey(event: KeyboardEvent) {
    const key = shortcutKey(event)?.toLowerCase()
    if (key === ' ') {
      event.preventDefault()
      goOn()
    } else if (key === 'p' && (isDone || question.kind === 'meaning')) play()
    const option = options[Number(key) - 1]
    if (option) choose(option)
  }
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep label={TITLES[question.kind]}>
  <p class="text-center text-sm opacity-70">
    {TITLES[question.kind]}
    {#if question.kind === 'build'}Choose {right.length}.{/if}
  </p>
  {#if isAboutShape}
    <p class="flex flex-wrap justify-center gap-1 text-5xl" lang="zh">
      {#each splitAtGap(phrase, question.right) as part}
        {#if part || isDone}
          <span class={[!part && 'text-primary-300']}>
            {part ?? question.right}
          </span>
        {:else}
          <span
            class="size-[1.1em] rounded-lg border-2 border-dashed border-surface-400"
            role="img"
            aria-label="missing"
          ></span>
        {/if}
      {/each}
    </p>
    <p class="text-center">
      <span class="text-lg text-secondary-300">
        {convertPinyinToToneMarks(phrase.pinyinText)}
      </span>
      <span class="line-clamp-2">{meaning}</span>
    </p>
  {:else}
    <div class="flex items-center justify-center gap-1">
      <p class="text-center text-5xl" lang="zh">{phrase.charText}</p>
      {#if question.kind === 'meaning'}
        <ReadButton charText={phrase.charText} pinyinText={phrase.pinyinText} />
      {/if}
    </div>
  {/if}

  {#if isDone}
    <section
      class="animate-rise-in relative grid gap-2 rounded-lg bg-surface-500/10 p-4"
      {@attach scrollToShow}
    >
      <h2
        class="pr-11 font-medium outline-none"
        tabindex="-1"
        {@attach takeFocus}
      >
        {isRight ? 'Right' : 'Not yet. It comes back in a moment.'}
      </h2>
      <!-- in the corner, so that a word of four characters keeps its line -->
      <EntryButton {phrase} class="absolute! top-0 right-4" />
      <div class="flex items-center gap-3">
        <TextDisplay
          class="min-w-0 cursor-pointer text-3xl"
          charText={phrase.charText}
          pinyinText={phrase.pinyinText}
          characterViewOptions={{ showColor: true, showPinyin: true }}
        />
        {#if tones}<ToneContour {tones} class="h-8 shrink-0" />{/if}
        <ReadButton
          class="ml-auto"
          charText={phrase.charText}
          pinyinText={phrase.pinyinText}
        />
      </div>
      <p class="line-clamp-2 text-sm">{meaning}</p>
      {#if question.kind === 'tones' && change}
        <p class="text-sm opacity-80">{change}</p>
      {/if}
    </section>
  {/if}

  {#snippet actions()}
    <div
      class={[
        'grid w-full max-w-sm gap-2',
        question.kind === 'tones' && 'grid-cols-2',
        question.kind === 'find' && 'grid-cols-4',
        question.kind === 'build' && 'grid-cols-3',
      ]}
    >
      {#each options as option (option)}
        {const isChosen = $derived(chosen.includes(option))}
        {const isGood = $derived(isDone && right.includes(option))}
        {const isBad = $derived(isDone && isChosen && !isGood)}
        <button
          type="button"
          class={[
            'relative flex items-center justify-center rounded-lg px-7 py-2 ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
            isAboutShape ? 'h-16 text-3xl' : 'min-h-13',
            question.kind === 'tones' && 'text-lg',
            isGood && 'bg-success-500/25 ring-success-400',
            isBad && 'bg-error-500/25 ring-error-400',
            !isDone && isChosen && 'bg-primary-500/25 ring-primary-400',
            !isGood &&
              !isBad &&
              !(isChosen && !isDone) &&
              'bg-surface-500/10 ring-surface-300-700',
            isDone && !isGood && !isBad && 'opacity-50',
          ]}
          aria-pressed={question.kind === 'build' ? isChosen : undefined}
          aria-disabled={isDone}
          onclick={() => choose(option)}
        >
          <span
            class={[!isAboutShape && 'line-clamp-2']}
            lang={isAboutShape ? 'zh' : undefined}
          >
            {option}
          </span>
          {#if isGood}
            <Check
              class="absolute top-1.5 right-1.5 size-5 text-success-300"
              aria-label="right"
            />
          {:else if isBad}
            <X
              class="absolute top-1.5 right-1.5 size-5 text-error-300"
              aria-label="wrong"
            />
          {/if}
        </button>
      {/each}
    </div>
    <NextButton label="Next" isShown={isDone} onclick={goOn} />
  {/snippet}
</TrainingStep>
