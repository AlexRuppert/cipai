<!-- Rates each answer in its own ring of the dial. -->
<script lang="ts">
  import type { DialRing, DialButton } from '@/lib/dial'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { DIRECTIONS } from '@/lib/flashcard/directions'
  import { RATING_ANGLES, RATINGS } from '@/lib/flashcard/rating-keys'
  import { ANSWER_COLORS, RATING_LOOKS } from '@/lib/flashcard/rating-looks'
  import {
    formatInterval,
    type ReviewItem,
    type ReviewRating,
    type SelectedRatings,
  } from '@/lib/flashcard/review'
  import { keyHint } from '@/lib/shortcuts'
  import type { CardDirection } from '@/server/db/schema'
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import Dial from './Dial.svelte'

  interface Props {
    directions: ReviewItem['directions']
    selected: SelectedRatings
    /** Outlined, because the keyboard rates it next. */
    marked?: CardDirection
    /** The same, also before a key was pressed. */
    keyed?: CardDirection
    isLeft?: boolean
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
    isLeft = false,
    hasConfirm = false,
    canConfirm = false,
    onRate,
    onConfirm,
  }: Props = $props()

  /** The dial appears where "Show answer" was tapped; after that, quick taps are fine. */
  const isSecondTap = createDoubleTapGuard()
  let isReady = false
  function handleTap(action: () => void) {
    isReady ||= !isSecondTap()
    if (isReady) action()
  }

  interface Part extends DialButton {
    rating: ReviewRating
    interval?: number
  }

  const rings = $derived<DialRing<Part>[]>(
    directions.map(({ direction, intervals }) => {
      const { name, symbol } = DIRECTIONS[direction].answer
      const colors = ANSWER_COLORS[name]!
      const chosen = selected[direction]
      return {
        label: name,
        isMarked: marked === direction,
        legClass: `text-white ${colors.cap}`,
        legText: symbol,
        parts: RATINGS.map((rating, index) => ({
          rating,
          interval: intervals?.[rating],
          label: RATING_LOOKS[rating].label,
          from: RATING_ANGLES[rating][0],
          to: RATING_ANGLES[rating][1],
          class: [
            chosen === rating ? RATING_LOOKS[rating].chosenClass : colors.part,
            chosen && chosen !== rating && 'opacity-60',
          ],
          isPressed: chosen === rating,
          keys: keyed === direction ? keyHint(String(index + 1)) : undefined,
          onclick: () => handleTap(() => onRate(direction, rating)),
        })),
      }
    }),
  )
  const hub = $derived(
    hasConfirm
      ? {
          label: 'Confirm',
          class: canConfirm
            ? 'preset-filled-primary-500 active:brightness-125'
            : 'bg-surface-100-900',
          disabled: !canConfirm,
          keys: keyHint('Space'),
          onclick: () => handleTap(onConfirm),
        }
      : undefined,
  )
</script>

<Dial {rings} {hub} {isLeft}>
  {#snippet content({ rating, interval }: Part)}
    {const { icon: Icon, iconClass } = $derived(RATING_LOOKS[rating])}
    <Icon class={iconClass} />
    {#if interval !== undefined}
      <span class="opacity-70">{formatInterval(interval)}</span>
    {/if}
  {/snippet}
  {#snippet hubContent()}
    <ArrowRight class={['size-8', !canConfirm && 'opacity-30']} />
  {/snippet}
</Dial>
