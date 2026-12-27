<!-- The answers to choose from in a training, with what was right and wrong. -->
<script lang="ts">
  import { joinWords, type MarkedWord } from '@/lib/grammar/grammar'
  import Check from '@lucide/svelte/icons/check'
  import X from '@lucide/svelte/icons/x'
  import GrammarPlain from './GrammarPlain.svelte'

  interface Props {
    options: MarkedWord[][]
    right: string
    /** Then the right one is shown. */
    isDone: boolean
    /** What was chosen by mistake. */
    wrong: readonly string[]
    /** Single words, two in a row; otherwise sentences. */
    areWords: boolean
    onChoose: (text: string) => void
  }
  let { options, right, isDone, wrong, areWords, onChoose }: Props = $props()
</script>

<div class={['grid w-full max-w-sm gap-3', areWords && 'grid-cols-2']}>
  {#each options as option}
    {const text = $derived(joinWords(option))}
    {const isRight = $derived(isDone && text === right)}
    {const isWrong = $derived(wrong.includes(text))}
    <button
      type="button"
      class={[
        'relative flex min-h-16 items-center rounded-lg py-2 ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
        areWords ? 'justify-center px-3' : 'pr-9 pl-3.5 text-left',
        isRight && 'bg-success-500/25 ring-success-400',
        isWrong && 'bg-error-500/25 ring-error-400',
        !isRight && !isWrong && 'bg-surface-500/10 ring-surface-300-700',
        isDone && !isRight && !isWrong && 'opacity-50',
      ]}
      aria-label={text}
      aria-disabled={isDone || isWrong}
      onclick={() => onChoose(text)}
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
