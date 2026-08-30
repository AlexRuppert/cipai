<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { ReviewItem } from '@/stores/review'
  import Card from './Card.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import { Eye, RotateCcw, Check, Sparkle } from '@lucide/svelte'
  import { definitionsElement } from './InfoCard.svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import { type FsrsRating } from '@/server/db/schema'
  import ReadButton from './ReadButton.svelte'

  interface Props extends CustomElement {
    item: ReviewItem
    isRevealed?: boolean
  }

  let { item, isRevealed = false, class: className, ...rest }: Props = $props()

  let phrase = $derived(item.flashcard.phrase)

  let currentRating = $state<FsrsRating | null>(null)

  function handleRatingChange(value: string) {
    currentRating = value as FsrsRating
  }
</script>

<Card
  class={[
    'rounded-lg overflow-hidden max-w-sm place-self-center w-full',
    className,
  ]}
  border
>
  <div class="p-4 relative">
    <TextDisplay
      class={[
        `text-4xl cursor-pointer grow`,
        phrase.charText.length <= 5 && `flex place-content-center`,
      ]}
      charText={phrase.charText}
      pinyinText={phrase.pinyinText}
      characterViewOptions={{
        showColor: isRevealed,
        showPinyin: isRevealed,
      }}
      onclick={() => {
        //readAloud(phrase.charText, phrase.pinyinText)
      }}
    />
    {#if isRevealed}
      <ReadButton
        class="absolute right-0 top-0 size-10 text-secondary-200"
        charText={phrase.charText}
        pinyinText={phrase.pinyinText}
      />

      <hr class="hr py-2 mt-4 -mx-4 w-[calc(100%+2rem)]" />
      {@render definitionsElement(phrase.definitions, 'py-2!')}
    {/if}
  </div>
</Card>
<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg p-6 flex flex-col gap-2 min-h-64 place-items-center place-content-center',
    className,
  ]}
  {...rest}
></div>
