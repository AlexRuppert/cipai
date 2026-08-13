<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhrasesGetResult } from '@/server/api/dictionary/phrases/phrases.schema'
  import Card from './Card.svelte'
  import type {
    CopyMenuOption,
    CopyMenuSelectionContext,
  } from './CopyButton.svelte'
  import {
    definitionsElement,
    exampleElement,
    posElement,
    wordDisplay,
    wordFooterElement,
  } from './InfoCard.svelte'
  interface Props extends CustomElement {
    phrase: PhrasesGetResult
    copyMenuOptions?: CopyMenuOption[]
    onCopyMenuSelect?: (
      context: CopyMenuSelectionContext,
    ) => void | Promise<void>
  }
  let {
    phrase,
    class: className,
    copyMenuOptions = [],
    onCopyMenuSelect,
    ...rest
  }: Props = $props()
</script>

{#snippet segmentChip(segment: PhrasesGetResult['segments'][number])}
  <button
    type="button"
    class="chip preset-tonal-brand hover:preset-tonal text-lg py-0 pointer-events-none"
  >
    {segment.charText}
  </button>
{/snippet}

{#snippet segmentCard(segment: PhrasesGetResult['segments'][number])}
  <div
    class="flex flex-col gap-1 rounded-lg border border-secondary-200/10 bg-secondary-900/20 grow basis-[min(16rem,100%)]"
  >
    {@render wordDisplay(
      segment.charText,
      segment.pinyinText,
      'text-xl',
      copyMenuOptions,
      onCopyMenuSelect,
    )}
    {@render definitionsElement(segment.definitions, 'py-2!')}
    {@render posElement(segment.pos)}
  </div>
{/snippet}

{#snippet segmentList(segments: PhrasesGetResult['segments'])}
  <div class="flex flex-wrap gap-2 m-2">
    {#each segments as segment}
      {@render segmentCard(segment)}
    {/each}
  </div>
{/snippet}

<Card class={[' preset-tonal rounded-lg overflow-hidden', className]} border>
  <div class="flex flex-col" {...rest}>
    {@render wordDisplay(
      phrase.charText,
      phrase.pinyinText,
      'text-4xl',
      copyMenuOptions,
      onCopyMenuSelect,
    )}
    <hr class="hr" />
    {#if phrase.segments.length > 0}
      <details class="disclosure group">
        <summary
          class="group-open:bg-primary-700/20 rounded-none! px-2! text-xl! cursor-pointer disclosure-summary flex flex-wrap gap-2"
        >
          {#each phrase.segments as segment}
            {@render segmentChip(segment)}
          {/each}
        </summary>

        {@render segmentList(phrase.segments)}
      </details>
    {/if}
    <hr class="hr" />
    {@render definitionsElement(phrase.definitions)}
    {#if phrase.example}
      <hr class="hr" />
      {@render exampleElement(
        {
          charText: phrase.example?.charText ?? '',
          pinyinText: phrase.example?.pinyinText ?? '',
          translation: phrase.example?.translation ?? '',
        },
        copyMenuOptions,
        onCopyMenuSelect,
      )}
    {/if}
    <hr class="hr" />
  </div>
  {@render wordFooterElement(phrase)}
</Card>
