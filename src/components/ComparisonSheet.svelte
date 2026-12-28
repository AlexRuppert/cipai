<!-- How words differ, by AI. Open for as long as it exists; closing it does not stop the request. -->
<script lang="ts">
  import type { ComparedWord } from '@/lib/llm/parseComparison'
  import { llmApiKey } from '@/stores/app'
  import { askComparison, comparisonState } from '@/stores/comparison'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import AiKeyNeeded from './AiKeyNeeded.svelte'
  import BottomSheet from './BottomSheet.svelte'
  import ExampleSentence from './ExampleSentence.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import TextDisplay from './TextDisplay.svelte'

  interface Props {
    words: ComparedWord[]
    onClose: () => void
  }
  let { words, onClose }: Props = $props()

  const status = $derived(comparisonState(words))
  const title = $derived(words.map(({ charText }) => charText).join(' · '))
</script>

<BottomSheet {title} {onClose}>
  <div class="relative min-h-24">
    {#if !llmApiKey.value && !status}
      <AiKeyNeeded onLeave={onClose} />
    {:else if status?.isLoading}
      <LoadingBar />
      <p class="py-8 text-center text-sm opacity-60">Comparing…</p>
    {:else if status?.error}
      <p class="animate-rise-in py-4 text-error-100" role="alert">
        {status.error}
      </p>
    {:else if status?.comparison}
      <div class="animate-rise-in grid gap-3 wrap-anywhere">
        <p>{status.comparison.difference} {@render aiBadge()}</p>
        {#each status.comparison.words as word (word.charText + word.pinyinText)}
          <section class="grid gap-1 border-t border-surface-500/20 pt-2">
            <TextDisplay
              class="text-2xl"
              charText={word.charText}
              pinyinText={word.pinyinText}
              characterViewOptions={{ showColor: true, showPinyin: true }}
            />
            <p>{word.use}</p>
            {#if word.example}
              <ExampleSentence
                example={word.example}
                markedText={word.charText}
              />
            {/if}
          </section>
        {/each}
      </div>
    {/if}
  </div>
  {#snippet footer()}
    <Dialog.CloseTrigger class="btn preset-tonal h-11 flex-1">
      Close
    </Dialog.CloseTrigger>
    {#if llmApiKey.value && status && !status.isLoading}
      <button
        type="button"
        class="btn preset-tonal h-11 flex-1"
        onclick={() => askComparison(words)}
      >
        {status.error ? 'Try again' : 'Ask again'}
      </button>
    {/if}
  {/snippet}
</BottomSheet>
