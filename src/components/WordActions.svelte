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
  import { hotkey } from '@/lib/shortcuts'
  import AiAskButton from './AiAskButton.svelte'
  import CardIcon from './CardIcon.svelte'
  import CorrectButton from './CorrectButton.svelte'
  import { toaster } from './Toaster.svelte'

  interface Props {
    phrase: PhraseDto.Output.Get
    canCompare: boolean
    canCorrect: boolean
  }
  let { phrase, canCompare, canCorrect }: Props = $props()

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
    <AiAskButton
      label="Explain"
      key="E"
      busyLabel="Explaining…"
      isBusy={explanationState(phrase.key)?.isLoading}
      onclick={() => explain(phrase)}
    />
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
      {...hotkey('C', 'Select to compare')}
      aria-pressed={isChosen}
      onclick={toggle}
    >
      <CardIcon
        name="git-compare-arrows"
        class={['size-4', !isChosen && 'opacity-60']}
      />
    </button>
  {/if}
</div>
