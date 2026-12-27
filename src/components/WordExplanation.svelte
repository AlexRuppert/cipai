<!-- What AI says about a word: how it is used at a glance, the rest folds out. -->
<script lang="ts">
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { llmApiKey } from '@/stores/app'
  import {
    deleteExplanation,
    explain,
    explanationState,
  } from '@/stores/explanations'
  import RotateCw from '@lucide/svelte/icons/rotate-cw'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import AiKeyNeeded from './AiKeyNeeded.svelte'
  import Disclosure from './Disclosure.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import SimilarWord from './SimilarWord.svelte'

  interface Props {
    /** With what AI added, see `withExplanation`. */
    phrase: PhraseDto.Output.Get
  }
  let { phrase }: Props = $props()

  const status = $derived(explanationState(phrase.key))
  const explanation = $derived(phrase.explanation)
</script>

{#snippet iconButton(label: string, Icon: typeof Trash2, onclick: () => void)}
  <button
    type="button"
    class="btn-icon size-11 shrink-0"
    aria-label={label}
    title={label}
    disabled={status?.isLoading}
    {onclick}
  >
    <Icon class="size-4 opacity-60" />
  </button>
{/snippet}

<div class="relative">
  {#if status?.isLoading}<LoadingBar />{/if}
  {#if explanation}
    <hr class="hr" />
    <!-- a new answer is open, a saved one is not -->
    <Disclosure
      open={!!status?.explanation}
      class="line-clamp-2 leading-snug wrap-anywhere group-open:line-clamp-none"
    >
      {#snippet summary()}
        {@render aiBadge()}
        {explanation.usage}
      {/snippet}
      <div class="pl-2 wrap-anywhere">
        <div class="flex items-center">
          <p class="min-w-0 grow text-sm opacity-60">
            {explanation.similar ? 'Similar words' : ''}
          </p>
          {@render iconButton('Explain again', RotateCw, () => explain(phrase))}
          {@render iconButton('Delete explanation', Trash2, () =>
            deleteExplanation(phrase.key),
          )}
        </div>
        {#if explanation.similar}
          <ul aria-label="Similar words">
            {#each explanation.similar as word (word.charText + word.pinyinText)}
              <SimilarWord {word} to={phrase} />
            {/each}
          </ul>
        {/if}
      </div>
    </Disclosure>
  {/if}
  {#if status?.needsKey && !llmApiKey.value}
    <div class="px-2"><AiKeyNeeded /></div>
  {:else if status?.error}
    <p class="animate-rise-in px-2 pb-2 text-sm text-error-100" role="alert">
      {status.error}
    </p>
  {/if}
</div>
