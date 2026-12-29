<!-- What AI says about a word: how it is used at a glance, the rest folds out. -->
<script lang="ts">
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import {
    deleteExplanation,
    explain,
    explanationState,
  } from '@/stores/explanations'
  import AiAnswerActions from './AiAnswerActions.svelte'
  import AiProblem from './AiProblem.svelte'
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

<div class="relative">
  {#if status?.isLoading}<LoadingBar />{/if}
  {#if explanation}
    <hr class="hr" />
    <!-- a new answer is open, a saved one is not -->
    <Disclosure
      open={!!status?.answer}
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
          <AiAnswerActions
            againLabel="Explain again"
            deleteLabel="Delete explanation"
            isBusy={status?.isLoading}
            onAgain={() => explain(phrase)}
            onDelete={() => deleteExplanation(phrase.key, explanation)}
          />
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
  <AiProblem {status} class="px-2" />
</div>
