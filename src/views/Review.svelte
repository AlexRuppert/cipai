<script lang="ts">
  import ReviewCard from '@/components/ReviewCard.svelte'
  import Spinner from '@/components/Spinner.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { FsrsRating } from '@/server/db/schema'
  import { reviewSession, type ReviewItem } from '@/stores/review'
  import { Progress, SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import { Check, Eye, RotateCcw, Sparkle, Sparkles } from '@lucide/svelte'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  let isLoading = $state<boolean>(false)
  let currentIndex = $state<number>(0)
  let isRevealed = $state<boolean>(false)
  let currentRating = $state<FsrsRating | null>(null)

  function handleRatingChange(value: string) {
    currentRating = value as FsrsRating
  }

  // TODO: for testing only, fetch all flashcards and review their first active direction
  async function loadTestSession() {
    isLoading = true
    const flashcards: FlashcardDto.Output.Get[] =
      (await FlashcardsApi.getFlashcards('')) ?? []

    const items: ReviewItem[] = flashcards.flatMap((flashcard) => {
      const direction =
        flashcard.directions.find((d) => d.isActive) ?? flashcard.directions[0]
      return direction ? [{ flashcard, direction: direction.direction }] : []
    })

    currentIndex = 0
    reviewSession.value = { meta: {}, items }
    isLoading = false
  }

  if (!reviewSession.value) {
    loadTestSession()
  }

  const items = $derived(reviewSession.value?.items ?? [])
  const total = $derived(items.length)
  const currentItem = $derived(items[currentIndex])
  const progressValue = $derived(total > 0 ? (currentIndex / total) * 100 : 0)

  const ratingOptions: {
    rating: FsrsRating
    label: string
    icon: typeof RotateCcw
    class: string
  }[] = [
    {
      rating: 'again',
      label: 'Again',
      icon: RotateCcw,
      class: 'bg-error-500/10 ring-1 ring-error-500 text-error-50',
    },
    {
      rating: 'good',
      label: 'Good',
      icon: Check,
      class: 'bg-success-500/10 ring-1 ring-success-500 text-success-200',
    },
    {
      rating: 'easy',
      label: 'Easy',
      icon: Sparkles,
      class: 'bg-tertiary-500/10 ring-1 ring-tertiary-500 text-tertiary-50',
    },
  ]

  function handleRate(rating: FsrsRating) {
    // TODO: submit rating to the backend once a review endpoint exists
    console.log('Rated', currentItem, rating)
    currentIndex += 1
  }
</script>

{#snippet reviewRating(
  currentvalue: FsrsRating | null,
  onValueChange: (value: string) => void,
)}
  <SegmentedControl
    defaultValue={null}
    onValueChange={({ value }: { value: string | null }) =>
      onValueChange(value ?? '')}
  >
    <SegmentedControl.Control class="p-1">
      <SegmentedControl.Indicator
        class={[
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
          <RotateCcw class="size-4 text-error-50" />
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
      <SegmentedControl.Item
        value={'good' as const}
        title="Good"
        aria-label="Good"
      >
        <SegmentedControl.ItemText>
          <Check class="size-4 text-success-400" />
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
      <SegmentedControl.Item
        value={'easy' as const}
        title="Easy"
        aria-label="Easy"
      >
        <SegmentedControl.ItemText>
          <Sparkle class="size-4 text-primary-50" />
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
    </SegmentedControl.Control>
  </SegmentedControl>
{/snippet}

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden flex flex-col h-full',
    className,
  ]}
  {...rest}
>
  {#if total > 0}
    <div class="grid grid-cols-[1fr_auto] items-center gap-4 p-3">
      <Progress value={progressValue} max={100}>
        <Progress.Track class="bg-secondary-50-950">
          <Progress.Range class="bg-secondary-500" />
        </Progress.Track>
      </Progress>
      <p class="text-sm opacity-70 whitespace-nowrap">
        {Math.min(currentIndex, total)}/{total}
      </p>
    </div>
  {/if}
  <div class="flex flex-col gap-2 p-2 relative min-h-20 grow! h-full">
    {#if isLoading}
      <Spinner class="place-self-center absolute" sizeClass="size-24"></Spinner>
    {/if}
    {#if currentItem}
      <ReviewCard item={currentItem} {isRevealed} />
    {:else if !isLoading}
      <p class="text-center text-sm opacity-50">Nothing to review</p>
    {/if}
  </div>
  <div>{@render reviewRating(currentRating, handleRatingChange)}</div>
  <!--
  {#if currentItem}
    <div
      class="grid grid-cols-3 gap-2 p-2 py-4 border-t border-surface-300-700"
    >
      {#each ratingOptions as option (option.rating)}
        <button
          type="button"
          class={['btn flex flex-col gap-1 py-3 ring-1', option.class]}
          onclick={() => handleRate(option.rating)}
        >
          <option.icon class="size-5" />
          <span class="text-sm">{option.label}</span>
        </button>
      {/each}
    </div>
  {/if}-->
  <div class="absolute bottom-0 right-0">
    <button
      type="button"
      class="btn btn-icon-2xl preset-tonal-brand hover:preset-tonal w-full rounded-full"
      onclick={() => (isRevealed = !isRevealed)}
    >
      <Eye class="inline-block mr-2" />
    </button>
  </div>
</div>
