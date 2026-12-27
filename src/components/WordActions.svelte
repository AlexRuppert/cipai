<!-- What can be done with a word, in the last line of its card. -->
<script lang="ts">
  import {
    isSelected,
    MAX_COMPARED,
    toggleWord,
  } from '@/lib/llm/word-selection'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { wordsToCompare } from '@/stores/comparison'
  import { explain, explanationState } from '@/stores/explanations'
  import GitCompareArrows from '@lucide/svelte/icons/git-compare-arrows'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import CorrectButton from './CorrectButton.svelte'
  import { toaster } from './Toaster.svelte'

  interface Props {
    phrase: PhraseDto.Output.Get
    canCompare: boolean
    canCorrect: boolean
  }
  let { phrase, canCompare, canCorrect }: Props = $props()

  const isExplaining = $derived(!!explanationState(phrase.key)?.isLoading)
  const isChosen = $derived(isSelected(wordsToCompare.value, phrase))

  function toggle() {
    const words = toggleWord(wordsToCompare.value, phrase)
    if (words) wordsToCompare.value = words
    else
      toaster.info({ title: `At most ${MAX_COMPARED} words can be compared.` })
  }
</script>

<div class="-mr-2 flex shrink-0 items-center">
  {#if !phrase.explanation}
    <button
      type="button"
      class="flex h-11 items-center gap-1.5 px-2 text-violet-200 opacity-80 transition-opacity disabled:opacity-40"
      disabled={isExplaining}
      onclick={() => explain(phrase)}
    >
      <Sparkles class="size-4" />
      {isExplaining ? 'Explaining…' : 'Explain'}
    </button>
  {/if}
  {#if canCorrect}<CorrectButton entry={phrase} />{/if}
  {#if canCompare}
    <button
      type="button"
      class={[
        'btn-icon size-11 shrink-0 transition-colors',
        isChosen && 'text-primary-400',
      ]}
      aria-label={`Select ${phrase.charText} to compare`}
      title="Select to compare"
      aria-pressed={isChosen}
      onclick={toggle}
    >
      <GitCompareArrows class={['size-4', !isChosen && 'opacity-60']} />
    </button>
  {/if}
</div>
