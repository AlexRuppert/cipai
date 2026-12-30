<!-- Rates each answer in its own panel, side by side; for wide screens. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { DIRECTIONS } from '@/lib/flashcard/directions'
  import { RATINGS } from '@/lib/flashcard/rating-keys'
  import { ANSWER_COLORS, RATING_LOOKS } from '@/lib/flashcard/rating-looks'
  import {
    formatInterval,
    type ReviewItem,
    type ReviewRating,
    type SelectedRatings,
  } from '@/lib/flashcard/review'
  import { keyHint } from '@/lib/shortcuts'
  import type { CardDirection } from '@/server/db/schema'
  import MainButton from './MainButton.svelte'

  interface Props {
    directions: ReviewItem['directions']
    selected: SelectedRatings
    /** Outlined, because the keyboard rates it next. */
    marked?: CardDirection
    /** The same, also before a key was pressed. */
    keyed?: CardDirection
    hasConfirm?: boolean
    canConfirm?: boolean
    onRate: (direction: CardDirection, rating: ReviewRating) => void
    onConfirm: () => void
  }
  let {
    directions,
    selected,
    marked,
    keyed,
    hasConfirm = false,
    canConfirm = false,
    onRate,
    onConfirm,
  }: Props = $props()

  /** The panels appear where "Show answer" was clicked; after that, quick clicks are fine. */
  const isSecondTap = createDoubleTapGuard()
  let isReady = false
  function handleTap(action: () => void) {
    isReady ||= !isSecondTap()
    if (isReady) action()
  }

  /** A click leaves the focus on the card, so that the keys keep working. */
  const keepFocus = (event: MouseEvent) => event.preventDefault()
</script>

<div class="animate-rise-in flex w-full max-w-lg flex-col gap-3">
  <div class="flex justify-center gap-3">
    {#each directions as { direction, intervals } (direction)}
      {const { name, symbol } = $derived(DIRECTIONS[direction].answer)}
      {const colors = $derived(ANSWER_COLORS[name])}
      {const chosen = $derived(selected[direction])}
      <div
        role="group"
        aria-label={name}
        class={[
          'w-full max-w-64 overflow-hidden rounded-lg ring-2 transition-shadow duration-150 motion-reduce:transition-none',
          marked === direction ? 'ring-white/70' : 'ring-transparent',
        ]}
      >
        <p
          class={[
            'flex h-7 items-center justify-center gap-1.5 text-sm text-white',
            colors.cap,
          ]}
        >
          <span aria-hidden="true">{symbol}</span>
          {name}
        </p>
        <div class="mt-0.5 grid grid-cols-[1fr_1.4fr_1fr] gap-0.5">
          {#each RATINGS as rating, index (rating)}
            {const {
              label,
              icon: Icon,
              iconClass,
              chosenClass,
            } = RATING_LOOKS[rating]}
            <button
              type="button"
              class={[
                'flex h-20 flex-col items-center justify-center text-xs outline-none transition-[background-color,opacity] duration-150 hover:tint-12 focus-visible:tint-25 active:tint-25 motion-reduce:transition-none',
                chosen === rating ? chosenClass : colors.part,
                chosen && chosen !== rating && 'opacity-60',
              ]}
              aria-label={label}
              {...keyed === direction ? keyHint(String(index + 1)) : {}}
              aria-pressed={chosen === rating}
              onmousedown={keepFocus}
              onclick={() => handleTap(() => onRate(direction, rating))}
            >
              <span class="flex h-8 items-center">
                <Icon class={iconClass} />
              </span>
              <span class="font-medium">{label}</span>
              {#if intervals}
                <span class="opacity-70">
                  {formatInterval(intervals[rating])}
                </span>
              {/if}
            </button>
          {/each}
        </div>
      </div>
    {/each}
  </div>
  {#if hasConfirm}
    <MainButton
      isDisabled={!canConfirm}
      keys={keyHint('Space')}
      onmousedown={keepFocus}
      onclick={() => handleTap(onConfirm)}
    >
      Confirm
    </MainButton>
  {/if}
</div>
