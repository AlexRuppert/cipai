<!-- A sentence with a gap, or two sentences of which one is wrong. Created anew for each question. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { joinWords, readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import type { GapQuestion, PickQuestion } from '@/lib/grammar/practice'
  import { shortcutKey } from '@/lib/shortcuts'
  import { Check, X } from '@lucide/svelte'
  import GrammarAnswer from './GrammarAnswer.svelte'
  import GrammarPlain from './GrammarPlain.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: GapQuestion | PickQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    /** Only for a sentence that AI wrote for the user. */
    onRemove?: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext, onRemove }: Props =
    $props()

  const isGap = $derived(question.kind === 'gap')
  const options = $derived(
    question.kind === 'gap'
      ? question.options.map((word) => [word])
      : question.options.map(readWords),
  )
  const right = $derived(
    question.kind === 'gap'
      ? question.right
      : joinWords(readWords(question.marked)),
  )
  let chosen = $state<string | null>(null)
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
    const option = options[Number(key) - 1]
    if (option) choose(joinWords(option))
  }
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep
  label={isGap ? 'Which word is missing?' : 'Which sentence is right?'}
>
  <p class="heading">
    {isGap ? 'Which word is missing?' : 'Which sentence is right?'}
  </p>
  <p class="text-lg">{question.en}</p>
  {#if question.kind === 'gap' && !chosen}
    <p class="flex flex-wrap items-start gap-x-1 gap-y-2" lang="zh">
      {#each question.groups as { words: group, after }, index}
        <span class="flex items-start">
          {#if index === question.gap}
            <span
              class="h-9 w-12 rounded-lg border-2 border-dashed border-surface-400"
              role="img"
              aria-label="missing"
            ></span>
          {:else}
            <GrammarPlain words={group} />
          {/if}
          {#if after}
            <span class="text-[1.5rem] leading-none opacity-70">{after}</span>
          {/if}
        </span>
      {/each}
    </p>
  {/if}
  {#if chosen}
    <GrammarAnswer {question} isRight={chosen === right} {words} {onRemove} />
  {/if}
  {#snippet actions()}
    <div class={['grid w-full max-w-sm gap-3', isGap && 'grid-cols-2']}>
      {#each options as option}
        {const text = $derived(joinWords(option))}
        {const isRight = $derived(!!chosen && text === right)}
        {const isWrong = $derived(text === chosen && text !== right)}
        <button
          type="button"
          class={[
            'relative flex min-h-16 items-center rounded-lg py-2 ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
            isGap ? 'justify-center px-3' : 'pr-9 pl-3.5 text-left',
            isRight && 'bg-success-500/25 ring-success-400',
            isWrong && 'bg-error-500/25 ring-error-400',
            !isRight && !isWrong && 'bg-surface-500/10 ring-surface-300-700',
            chosen && !isRight && !isWrong && 'opacity-50',
          ]}
          aria-label={text}
          aria-disabled={!!chosen}
          onclick={() => choose(text)}
        >
          <GrammarPlain words={option} />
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
