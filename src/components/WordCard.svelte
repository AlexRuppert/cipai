<script lang="ts">
  import type { Word } from '@/lib/dictionary/word'
  import type { CustomElement } from '@/lib/svelte.svelte'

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
  interface Props extends CustomElement {
    word: Word
    textDisplayClass?: string
    copyMenuOptions?: CopyMenuOption[]
    onCopyMenuSelect?: (
      context: CopyMenuSelectionContext,
    ) => void | Promise<void>
  }
  let {
    word,
    class: className,
    textDisplayClass = 'text-4xl',
    copyMenuOptions = [],
    onCopyMenuSelect,
    ...rest
  }: Props = $props()
</script>

<Card
  class={['card preset-tonal rounded-lg overflow-hidden h-fit', className]}
  border
>
  <div class="flex flex-col" {...rest}>
    {@render wordDisplay(
      word.charText,
      word.pinyinToneNumbersText,
      textDisplayClass,
      copyMenuOptions,
      onCopyMenuSelect,
    )}
    <hr class="hr" />

    {@render definitionsElement(word.definitions)}
    {#if word.example}
      <hr class="hr" />
      {@render exampleElement(word.example, copyMenuOptions, onCopyMenuSelect)}
    {/if}
    <hr class="hr" />
  </div>
  {@render wordFooterElement(word.hsk, word.rank, word.pos, word.measureWord)}
</Card>
