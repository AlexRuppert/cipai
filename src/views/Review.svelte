<script lang="ts">
  import ReviewCard from '@/components/ReviewCard.svelte'
  import Spinner from '@/components/Spinner.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import {
    advanceReviewIndex,
    buildSubmittedRatings,
  } from '@/lib/flashcard/review'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { CardDirection, FsrsRating } from '@/server/db/schema'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { reviewSession, type ReviewItem } from '@/stores/review'
  import { Progress } from '@skeletonlabs/skeleton-svelte'
  import ReviewControl from '@/components/ReviewControl.svelte'
  import { goRoute } from '@/routes'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()
  let isRevealed = $state<boolean>(false)
  let isLoading = $state<boolean>(false)
  let currentIndex = $state<number>(0)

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
    reviewSession.value = { meta: { logs: [] }, items }
    isLoading = false
  }

  if (!reviewSession.value) {
    loadTestSession()
  }

  const items = $derived(reviewSession.value?.items ?? [])
  const total = $derived(items.length)
  const currentItem = $derived(items[currentIndex])
  const progressValue = $derived(total > 0 ? (currentIndex / total) * 100 : 0)

  function handleSubmitRating(
    ratings: { direction: CardDirection; rating: FsrsRating }[],
  ) {
    if (!currentItem || !reviewSession.value) {
      return
    }

    const reviewResults = ratings.map(({ direction, rating }) => {
      const directionObj = currentItem.flashcard.directions.find(
        (d) => d.direction === direction,
      )!
      return {
        flashcardId: currentItem.flashcard.id,
        flashcardDirectionId: directionObj.id,
        direction,
        rating,
      }
    })

    console.info('Review rating submission', reviewResults)

    isRevealed = false
    currentIndex = advanceReviewIndex(currentIndex, total)
  }
</script>

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden flex flex-col h-full',
    className,
  ]}
  {...rest}
>
  {#if total > 0}
    <div class="grid grid-cols-[auto_1fr_auto] items-center gap-4 p-3">
      <button
        type="button"
        class="btn btn-sm preset-filled-surface-200-800 rounded-full"
        onclick={() => goRoute('/library')}
      >
        Abort
      </button>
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
      <div class="flex flex-col items-center justify-center gap-4 h-full">
        <p class="text-center text-sm opacity-50">Nothing to review</p>
        <button
          type="button"
          class="btn preset-filled-primary-500 hover:preset-tonal rounded-full px-6"
          onclick={() => goRoute('/library')}
        >
          Back to Library
        </button>
      </div>
    {/if}
  </div>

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
  {#if currentItem}
    <ReviewControl
      class=" "
      flashcardDirectionDirection={currentItem.direction}
      {isRevealed}
      onRevealedStateChanged={(revealed) => (isRevealed = revealed)}
      onSubmitRating={(ratings) => handleSubmitRating(ratings)}
    />
  {/if}
</div>
