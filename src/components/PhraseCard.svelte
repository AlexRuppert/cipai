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
    wordDisplay,
    wordFooterElement,
  } from './InfoCard.svelte'
  import WordCard from './WordCard.svelte'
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
      <details class="disclosure">
        <summary
          class="my-2 text-xl! cursor-pointer disclosure-summary flex flex-wrap gap-2"
        >
          {#each phrase.segments as segment}
            <button
              type="button"
              class="chip preset-tonal-brand hover:preset-tonal text-lg py-0 pointer-events-none"
              >{segment.charText}</button
            >
          {/each}
        </summary>

        <!-- <div class="flex flex-wrap gap-2 m-2">
          {#each phrase.segments as segment}
            <WordCard
              word={segment}
              textDisplayClass="text-xl"
              class="from-secondary-900/30! grow"
              {copyMenuOptions}
              {onCopyMenuSelect}
            />
          {/each}
        </div> -->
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
