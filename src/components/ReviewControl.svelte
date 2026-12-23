<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { CardDirection } from '@/server/db/schema'
  import type { Component } from 'svelte'
  import { DIRECTIONS } from '@/lib/flashcard/directions'
  import {
    ArrowBigRight,
    Check,
    Eye,
    EyeOff,
    RotateCcw,
    Sparkle,
  } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import {
    buildRatings,
    formatInterval,
    type ReviewItem,
    type ReviewRating,
    type SelectedRatings,
  } from '@/lib/flashcard/review'

  type Direction = ReviewItem['directions'][number]

  interface Props extends CustomElement {
    directions: ReviewItem['directions']
    onRevealedStateChanged: (isRevealed: boolean) => void
    isRevealed: boolean
    isSaving?: boolean
    onSubmitRating: (
      ratings: NonNullable<ReturnType<typeof buildRatings>>,
    ) => void
  }
  let {
    directions,
    isSaving = false,
    onRevealedStateChanged,
    isRevealed,
    class: className,
    onSubmitRating,
    ...rest
  }: Props = $props()

  // Kept until the parent shows the next prompt, so a failed save can be repeated.
  let selected = $state<SelectedRatings>({})
  const ratings = $derived(buildRatings(directions, selected))

  /** Good is the normal answer and the easiest to hit; Easy is meant to be rare. */
  const OPTIONS: {
    rating: ReviewRating
    label: string
    icon: Component<{ class?: string }>
    width: string
    iconClass: string
  }[] = [
    {
      rating: 'again',
      label: 'Again',
      icon: RotateCcw,
      width: 'w-12',
      iconClass: 'size-6 text-error-50',
    },
    {
      rating: 'good',
      label: 'Good',
      icon: Check,
      width: 'w-18',
      iconClass: 'size-8 text-success-400',
    },
    {
      rating: 'easy',
      label: 'Easy',
      icon: Sparkle,
      width: 'w-10',
      iconClass: 'size-4 text-primary-50 opacity-60',
    },
  ]

  function handleRatingChange(direction: CardDirection, value: string) {
    selected[direction] = value as ReviewRating
  }
</script>

{#snippet reviewRating({ direction, intervals }: Direction)}
  {const current = $derived(selected[direction] ?? null)}
  <SegmentedControl
    defaultValue={null}
    onValueChange={({ value }: { value: string | null }) =>
      handleRatingChange(direction, value ?? '')}
    value={current}
  >
    <SegmentedControl.Control class="p-1">
      <SegmentedControl.Indicator
        class={[
          'bg-transparent',
          'ring-1',
          current === 'again' && 'bg-error-500/10  ring-error-500',
          current === 'good' && 'bg-success-500/10 ring-success-500',
          current === 'easy' && 'bg-primary-500/10 ring-primary-500',
        ]}
      />
      {#each OPTIONS as { rating, label, icon: Icon, width, iconClass } (rating)}
        <SegmentedControl.Item
          value={rating}
          title={label}
          class={['flex-none h-14 px-0', width]}
        >
          <SegmentedControl.ItemText>
            <span class="flex flex-col items-center justify-center">
              <span class="h-8 flex items-center">
                <Icon class={iconClass} />
              </span>
              <span class="sr-only">{label}</span>
              {#if intervals}
                <span class="text-xs leading-4 text-surface-950-50 opacity-70">
                  {formatInterval(intervals[rating])}
                </span>
              {/if}
            </span>
          </SegmentedControl.ItemText>
          <SegmentedControl.ItemHiddenInput />
        </SegmentedControl.Item>
      {/each}
    </SegmentedControl.Control>
  </SegmentedControl>
{/snippet}

<div
  class="absolute bottom-0 left-0 right-0 flex place-content-center pb-[calc(--spacing(5)+env(safe-area-inset-bottom))] gap-3"
  {...rest}
>
  <div class="flex flex-col gap-4 relative">
    {#each directions as item (item.direction)}
      <div class="relative">
        <div
          class="absolute p-1 mr-2 mt-3 text-surface-200 right-full tracking-tight uppercase"
        >
          {DIRECTIONS[item.direction].answer.name}
        </div>
        {@render reviewRating(item)}
      </div>
    {/each}
    <div class="absolute left-full ml-4">
      <button
        type="button"
        onclick={() => ratings && onSubmitRating(ratings)}
        aria-label="Save and continue"
        class="btn size-18 btn-icon-2xl preset-filled-primary-500 hover:preset-tonal rounded-full"
        disabled={!ratings || isSaving}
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
        aria-label={isRevealed ? 'Hide answer' : 'Show answer'}
        onclick={() => onRevealedStateChanged(!isRevealed)}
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
