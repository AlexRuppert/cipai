<!-- Rates each answer in its own ring around the corner where the thumb is. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { DIRECTIONS } from '@/lib/flashcard/directions'
  import {
    DIAL_SIZE,
    dialHub,
    dialPart,
    dialRing,
    type DialShape,
  } from '@/lib/flashcard/rating-dial'
  import { RATINGS } from '@/lib/flashcard/rating-keys'
  import { ANSWER_COLORS, RATING_LOOKS } from '@/lib/flashcard/rating-looks'
  import {
    formatInterval,
    type ReviewItem,
    type ReviewRating,
    type SelectedRatings,
  } from '@/lib/flashcard/review'
  import type { CardDirection } from '@/server/db/schema'
  import { ArrowRight } from '@lucide/svelte'

  interface Props {
    directions: ReviewItem['directions']
    selected: SelectedRatings
    /** Outlined, because the keyboard rates it next. */
    marked?: CardDirection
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

  const place = (shape: DialShape) =>
    [
      `${isLeft ? 'left' : 'right'}:${shape.side}px`,
      `bottom:${shape.bottom}px`,
      `width:${shape.width}px`,
      `height:${shape.height}px`,
      `clip-path:path('${shape.path}')`,
    ].join(';')
  const placeLabel = ({ labelX, labelY }: DialShape) =>
    `left:${labelX}px;top:${labelY}px`

  /** A click leaves the focus on the card, so that Enter confirms and arrows scroll. */
  const keepFocus = (event: MouseEvent) => event.preventDefault()

  // the outline of a focused button would be cut off by its shape
  const PART_CLASS =
    'absolute pointer-events-auto outline-none transition-[background-color,opacity,filter] duration-150 motion-reduce:transition-none focus-visible:brightness-150'
  const LABEL_CLASS =
    'absolute flex -translate-1/2 flex-col items-center whitespace-nowrap text-sm leading-4'
</script>

<div
  class={[
    'animate-rise-in pointer-events-none absolute bottom-[env(safe-area-inset-bottom)] select-none touch-manipulation',
    isLeft ? 'left-0' : 'right-0',
  ]}
  style:width="{DIAL_SIZE}px"
  style:height="{DIAL_SIZE}px"
>
  {#each directions as { direction, intervals }, ring (direction)}
    {const { name, symbol } = $derived(DIRECTIONS[direction].answer)}
    {const colors = $derived(ANSWER_COLORS[name])}
    {const cap = $derived(dialPart(ring, 'cap', isLeft))}
    {const chosen = $derived(selected[direction])}
    <div role="group" aria-label={name}>
      <div
        class={[
          'absolute transition-colors duration-150 motion-reduce:transition-none',
          marked === direction ? 'bg-white' : 'bg-surface-50-950',
        ]}
        style={place(dialRing(ring, isLeft))}
      ></div>
      <div
        class={['absolute text-white', colors.cap]}
        style={place(cap)}
        aria-hidden="true"
      >
        <span
          class="absolute flex -translate-1/2 text-xl leading-6"
          style={placeLabel(cap)}
        >
          {symbol}
        </span>
      </div>
      {#each RATINGS as rating (rating)}
        {const {
          label,
          icon: Icon,
          iconClass,
          chosenClass,
        } = RATING_LOOKS[rating]}
        {const shape = $derived(dialPart(ring, rating, isLeft))}
        <button
          type="button"
          class={[
            PART_CLASS,
            'active:brightness-150',
            chosen === rating ? chosenClass : colors.part,
            chosen && chosen !== rating && 'opacity-60',
          ]}
          style={place(shape)}
          aria-label={label}
          aria-pressed={chosen === rating}
          title={label}
          onmousedown={keepFocus}
          onclick={() => handleTap(() => onRate(direction, rating))}
        >
          <span class={LABEL_CLASS} style={placeLabel(shape)}>
            <Icon class={iconClass} />
            {#if intervals}
              <span class="opacity-70">
                {formatInterval(intervals[rating])}
              </span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  {/each}
  {#if hasConfirm}
    {const hub = $derived(dialHub(isLeft))}
    <button
      type="button"
      class={[
        PART_CLASS,
        canConfirm
          ? 'preset-filled-primary-500 active:brightness-125'
          : 'bg-surface-100-900',
      ]}
      style={place(hub)}
      aria-label="Confirm"
      title="Confirm"
      disabled={!canConfirm}
      onmousedown={keepFocus}
      onclick={() => handleTap(onConfirm)}
    >
      <span class={LABEL_CLASS} style={placeLabel(hub)}>
        <ArrowRight class={['size-8', !canConfirm && 'opacity-30']} />
      </span>
    </button>
  {/if}
</div>
