<!-- One of four characters to choose. Created anew for each question. -->
<script lang="ts">
  import { splitAtGap, type TrainingWord } from '@/lib/characters/training'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { scrollToShow, takeFocus } from '@/lib/focus'
  import { shortcutKey } from '@/lib/shortcuts'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import Check from '@lucide/svelte/icons/check'
  import X from '@lucide/svelte/icons/x'
  import CharacterAnswer from './CharacterAnswer.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: Extract<CharactersDto.Question, { options: string[] }>
    words: ReadonlyMap<number, TrainingWord>
    glosses: ReadonlyMap<string, CharactersDto.Gloss>
    /** Why it is asked. */
    reason: string
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { question, words, glosses, reason, nextLabel, onAnswer, onNext }: Props =
    $props()

  const right = $derived(question.character.char)
  let chosen = $state<string | null>(null)
  const mistaken = $derived(
    chosen && chosen !== right ? glosses.get(chosen) : undefined,
  )
  /** From a word the user has, as the main meaning may be another one: 经 in 已经. */
  const example = $derived(
    question.kind === 'lookalikes'
      ? question.reading.wordIds
          .flatMap((id) => words.get(id) ?? [])
          .find(({ charText }) => charText !== right)
      : undefined,
  )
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
    const option = question.options[Number(key) - 1]
    if (option) choose(option)
  }
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep label="Which character is right?">
  <p class="text-center text-xs opacity-60">{reason}</p>
  {#if question.kind === 'gap'}
    <p class="text-center text-sm opacity-70">Which character is missing?</p>
    <p class="flex justify-center gap-1 text-5xl" lang="zh">
      {#each splitAtGap(question.word, right) as part}
        {#if part || chosen}
          <span class={[!part && 'text-primary-300']}>{part ?? right}</span>
        {:else}
          <span
            class="size-[1.1em] rounded-lg border-2 border-dashed border-surface-400"
            role="img"
            aria-label="missing"
          ></span>
        {/if}
      {/each}
    </p>
    <p class="line-clamp-2 text-center">
      {question.word.definitions.join(' / ')}
    </p>
  {:else}
    <p class="text-center text-sm opacity-70">
      They look alike. Which one is it?
    </p>
    <p class="text-center text-3xl text-secondary-300">
      {convertPinyinToToneMarks(question.reading.pinyin)}
    </p>
    <p class="line-clamp-2 text-center">
      {question.reading.definitions.join(' / ')}
    </p>
    {#if example}
      <!-- without Hanzi, which would be the answer -->
      <p class="line-clamp-1 text-center text-sm opacity-70">
        as in {convertPinyinToToneMarks(example.pinyinText)}, {example
          .definitions[0]}
      </p>
    {/if}
  {/if}

  {#if chosen}
    <section
      class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-3 rounded-lg bg-surface-500/10 p-4"
      {@attach scrollToShow}
    >
      <h2 class="font-medium outline-none" tabindex="-1" {@attach takeFocus}>
        {chosen === right ? 'Right' : `It was ${right}`}
      </h2>
      {#if mistaken}
        <p class="text-sm">
          You chose <span class="text-base" lang="zh">{mistaken.char}</span>
          {convertPinyinToToneMarks(mistaken.pinyin)}:
          {mistaken.definitions.join(' / ')}
        </p>
      {/if}
      <CharacterAnswer character={question.character} {words} />
    </section>
  {/if}
  {#snippet actions()}
    <div class="grid w-full max-w-sm grid-cols-2 gap-3">
      {#each question.options as option (option)}
        {const isRight = $derived(!!chosen && option === right)}
        {const isWrong = $derived(option === chosen && option !== right)}
        <button
          type="button"
          class={[
            'relative flex h-20 items-center justify-center rounded-lg text-4xl ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
            isRight && 'bg-success-500/25 ring-success-400',
            isWrong && 'bg-error-500/25 ring-error-400',
            !isRight && !isWrong && 'bg-surface-500/10 ring-surface-300-700',
            chosen && !isRight && !isWrong && 'opacity-50',
          ]}
          aria-disabled={!!chosen}
          onclick={() => choose(option)}
        >
          <span lang="zh">{option}</span>
          {#if isRight}
            <Check
              class="absolute top-1.5 right-1.5 size-5 text-success-300"
              aria-label="right"
            />
          {:else if isWrong}
            <X
              class="absolute top-1.5 right-1.5 size-5 text-error-300"
              aria-label="wrong"
            />
          {/if}
        </button>
      {/each}
    </div>
    <button
      type="button"
      class={[
        'btn preset-filled-primary-500 h-14 w-full max-w-sm shrink-0 rounded-full text-base',
        !chosen && 'invisible',
      ]}
      onclick={onNext}
    >
      {nextLabel}
    </button>
  {/snippet}
</TrainingStep>
