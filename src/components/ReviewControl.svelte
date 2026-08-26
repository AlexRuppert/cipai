<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { CardDirection, FsrsRating } from '@/server/db/schema'
  import {
    ArrowBigRight,
    Check,
    ChevronRight,
    Eye,
    EyeOff,
    RotateCcw,
    Sparkle,
  } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import {
    buildSubmittedRatings,
    getCompatibleDirections,
    getLabelForDirectionRating,
  } from '@/lib/flashcard/review'
  import { pick } from 'radashi'
  interface Props extends CustomElement {
    flashcardDirectionDirection: CardDirection
    onRevealedStateChanged: (isRevealed: boolean) => void
    isRevealed: boolean
    onSubmitRating: (
      ratings: { direction: CardDirection; rating: FsrsRating }[],
    ) => void
  }
  let {
    flashcardDirectionDirection,
    onRevealedStateChanged,
    isRevealed,
    class: className,
    onSubmitRating,
    ...rest
  }: Props = $props()

  let toBeRated = $derived(getCompatibleDirections(flashcardDirectionDirection))
  const RESET_RATING_OBJ = {
    hanzi_to_meaning: null,
    hanzi_to_pinyin: null,
    meaning_to_hanzi: null,
    meaning_to_pinyin: null,
    pinyin_to_meaning: null,
  }
  let currentRating = $state<Record<CardDirection, FsrsRating | null>>({
    ...RESET_RATING_OBJ,
  })

  $effect(() => {
    if (flashcardDirectionDirection) {
      currentRating = { ...RESET_RATING_OBJ }
    }
  })

  function handleRatingChange(ratingElement: CardDirection, value: string) {
    currentRating[ratingElement] = value as FsrsRating
  }

  function handleReveal() {
    isRevealed = !isRevealed

    onRevealedStateChanged(isRevealed)
  }

  function handleSubmitRating() {
    const ratings = buildSubmittedRatings(currentRating, toBeRated)

    if (ratings.length === 0) {
      return
    }

    currentRating = { ...RESET_RATING_OBJ }
    onSubmitRating(ratings)
  }
</script>

{#snippet reviewRating(
  currentvalue: FsrsRating | null,
  onValueChange: (value: string) => void,
  iconClass = 'size-4',
)}
  <SegmentedControl
    defaultValue={null}
    onValueChange={({ value }: { value: string | null }) =>
      onValueChange(value ?? '')}
    value={currentvalue}
  >
    <SegmentedControl.Control class="p-1">
      <SegmentedControl.Indicator
        class={[
          'bg-transparent',
          'ring-1',
          currentvalue === 'again' &&
            'bg-error-500/10  ring-error-500 text-error-50',
          currentvalue === 'good' &&
            'bg-success-500/10 ring-success-500 text-success-50',
          currentvalue === 'easy' &&
            'bg-primary-500/10 ring-primary-500 text-primary-50',
        ]}
      />
      <SegmentedControl.Item
        value={'again' as const}
        title="Again"
        aria-label="Again"
      >
        <SegmentedControl.ItemText>
          <RotateCcw class={['text-error-50', iconClass]} />
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
      <SegmentedControl.Item
        value={'good' as const}
        title="Good"
        aria-label="Good"
      >
        <SegmentedControl.ItemText>
          <Check class={['text-success-400', iconClass]} />
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
      <SegmentedControl.Item
        value={'easy' as const}
        title="Easy"
        aria-label="Easy"
      >
        <SegmentedControl.ItemText>
          <Sparkle class={['text-primary-50', iconClass]} />
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
    </SegmentedControl.Control>
  </SegmentedControl>
{/snippet}

<div
  class="absolute bottom-0 left-0 right-0 flex place-content-center pb-5 gap-3"
>
  <div class="flex flex-col gap-4 relative">
    {#each toBeRated as ratingElement}
      <div class="relative">
        <div
          class="absolute p-1 mr-2 mt-3 text-surface-200 right-full tracking-tight uppercase"
        >
          {getLabelForDirectionRating(ratingElement)}
        </div>
        {@render reviewRating(
          currentRating[ratingElement],
          (value: string) => handleRatingChange(ratingElement, value),
          'size-8',
        )}
      </div>
    {/each}
    <div class="absolute left-full ml-4">
      <button
        type="button"
        onclick={handleSubmitRating}
        class="btn size-18 btn-icon-2xl preset-filled-primary-500 hover:preset-tonal rounded-full"
        disabled={Object.values(pick(currentRating, toBeRated)).some(
          (value) => value == null,
        )}
      >
        <ArrowBigRight class="size-8"></ArrowBigRight>
      </button>
    </div>
    <div class="flex place-content-center">
      <button
        type="button"
        class={[
          'btn size-18 btn-icon-2xl preset-filled-secondary-400-600 hover:preset-tonal rounded-full',
          isRevealed ? 'bg-secondary-800' : '',
        ]}
        onclick={handleReveal}
      >
        {#if isRevealed}
          <EyeOff class="size-8" />
        {:else}
          <Eye class="size-8" />
        {/if}
      </button>
    </div>
  </div>
</div>
