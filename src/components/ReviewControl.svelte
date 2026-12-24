<!-- Shows the answer, then rates it. The last rating saves and moves on. -->
<script lang="ts">
  import type { CardDirection } from '@/server/db/schema'
  import type { Component } from 'svelte'
  import { DIRECTIONS } from '@/lib/flashcard/directions'
  import { Check, RotateCcw, Sparkle } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import {
    buildRatings,
    formatInterval,
    type ReviewItem,
    type ReviewRating,
    type SelectedRatings,
  } from '@/lib/flashcard/review'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { shortcutKey } from '@/lib/shortcuts'

  type Direction = ReviewItem['directions'][number]

  interface Props {
    directions: ReviewItem['directions']
    isRevealed: boolean
    /** Ratings can be chosen, but are only submitted once this is over. */
    isDisabled?: boolean
    onReveal: () => void
    /** `isLeaving`: the prompt disappeared right after the last rating. */
    onSubmitRating: (
      ratings: NonNullable<ReturnType<typeof buildRatings>>,
      isLeaving?: boolean,
    ) => void
  }
  let {
    directions,
    isRevealed,
    isDisabled = false,
    onReveal,
    onSubmitRating,
  }: Props = $props()

  /** Long enough to see what was chosen. */
  const HIGHLIGHT_MS = 200

  let selected = $state<SelectedRatings>({})
  const isSecondTap = createDoubleTapGuard()
  const ratings = $derived(buildRatings(directions, selected))

  /** While the highlight is shown, saves the ratings without moving on. */
  let submitNow: (() => void) | null = null

  $effect(() => {
    submitNow = null
    if (!ratings || isDisabled) return
    const chosen = ratings
    const submit = onSubmitRating
    submitNow = () => submit(chosen, true)
    const timer = setTimeout(() => {
      submitNow = null
      submit(chosen)
    }, HIGHLIGHT_MS)
    return () => clearTimeout(timer)
  })

  // leaving the screen before the time is up must not lose the answer
  $effect(() => () => submitNow?.())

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
      width: 'w-14',
      iconClass: 'size-6 text-error-50',
    },
    {
      rating: 'good',
      label: 'Good',
      icon: Check,
      width: 'w-22',
      iconClass: 'size-8 text-success-400',
    },
    {
      rating: 'easy',
      label: 'Easy',
      icon: Sparkle,
      width: 'w-12',
      iconClass: 'size-4 text-primary-50 opacity-60',
    },
  ]

  function rateRestGood() {
    for (const { direction } of directions) selected[direction] ??= 'good'
  }

  function handleMainButton() {
    if (isSecondTap()) return
    if (isRevealed) rateRestGood()
    else onReveal()
  }

  function handleKey(event: KeyboardEvent) {
    const key = shortcutKey(event)
    if (key === ' ') {
      event.preventDefault()
      handleMainButton()
      return
    }
    const option = isRevealed && OPTIONS[Number(key) - 1]
    const next = directions.find((d) => !selected[d.direction])
    if (option && next) selected[next.direction] = option.rating
  }

  function handleRatingChange(direction: CardDirection, value: string | null) {
    if (value) selected[direction] = value as ReviewRating
  }
</script>

<svelte:window onkeydown={handleKey} />

{#snippet reviewRating({ direction, intervals }: Direction)}
  {const current = $derived(selected[direction] ?? null)}
  <SegmentedControl
    defaultValue={null}
    onValueChange={({ value }: { value: string | null }) =>
      handleRatingChange(direction, value)}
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
  class={[
    'grid w-full gap-3 transition-opacity duration-150',
    !isRevealed && 'invisible opacity-0',
  ]}
>
  {#each directions as item (item.direction)}
    <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      <span class="text-right text-sm opacity-70">
        {DIRECTIONS[item.direction].answer.name}
      </span>
      {@render reviewRating(item)}
    </div>
  {/each}
</div>
<!-- one answer alone is rated with one tap above -->
<button
  type="button"
  class={[
    'btn h-14 w-full rounded-full text-base',
    isRevealed ? 'preset-tonal-success' : 'preset-filled-primary-500',
    isRevealed && directions.length === 1 && 'invisible',
  ]}
  onclick={handleMainButton}
>
  {#if isRevealed}
    <Check class="size-5" />
    {ratings || !Object.keys(selected).length ? 'Good for all' : 'Rest good'}
  {:else}
    Show answer
  {/if}
</button>
