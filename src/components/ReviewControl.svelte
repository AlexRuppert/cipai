<!-- Shows the answer, then rates it. The last rating or the button saves and moves on. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { nextToRate, ratingKeyAction } from '@/lib/flashcard/rating-keys'
  import {
    buildRatings,
    type ReviewItem,
    type ReviewRating,
    type SelectedRatings,
  } from '@/lib/flashcard/review'
  import { shortcutKey } from '@/lib/shortcuts'
  import type { CardDirection } from '@/server/db/schema'
  import { userSettings } from '@/stores/user-settings'
  import { MediaQuery } from 'svelte/reactivity'
  import RatingDial from './RatingDial.svelte'
  import RatingPanels from './RatingPanels.svelte'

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

  /** Tailwind's `md`, as for the layout in Review.svelte. */
  const isWide = new MediaQuery('width >= 48rem')

  /** Long enough to see what was chosen. */
  const HIGHLIGHT_MS = 200

  let selected = $state<SelectedRatings>({})
  const isSecondTap = createDoubleTapGuard()
  const ratings = $derived(buildRatings(directions, selected))
  const hasConfirm = $derived(userSettings.value.confirmRatings)

  /** Chosen with the arrow keys. */
  let chosenMark = $state<CardDirection | null>(null)
  const names = $derived(directions.map(({ direction }) => direction))
  const marked = $derived(chosenMark ?? nextToRate(names, selected))
  let usesKeyboard = $state<boolean>(false)

  /** While the highlight is shown, saves the ratings without moving on. */
  let submitNow: (() => void) | null = null

  $effect(() => {
    submitNow = null
    if (!ratings || isDisabled || hasConfirm) return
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

  function rate(direction: CardDirection, rating: ReviewRating) {
    selected[direction] = rating
    chosenMark = null
  }

  function confirm() {
    if (hasConfirm && ratings && !isDisabled) onSubmitRating(ratings)
  }

  function handleReveal() {
    if (!isSecondTap()) onReveal()
  }

  function handleKey(event: KeyboardEvent) {
    const key = shortcutKey(event)
    // neither scrolls nor presses the button that was clicked last
    if (key === ' ' || key === 'Enter') event.preventDefault()
    const action = ratingKeyAction(key, {
      isRevealed,
      directions: names,
      marked,
    })
    if (!action) return
    usesKeyboard = true
    if (action.type === 'reveal') handleReveal()
    else if (action.type === 'rate') rate(action.direction, action.rating)
    else if (action.type === 'mark') chosenMark = action.direction
    else confirm()
  }
</script>

<svelte:window onkeydown={handleKey} />

{#if isRevealed}
  {const shared = $derived({
    directions,
    selected,
    marked: usesKeyboard ? marked : undefined,
    hasConfirm,
    canConfirm: !!ratings && !isDisabled,
    onRate: rate,
    onConfirm: confirm,
  })}
  {#if isWide.current}
    <RatingPanels {...shared} />
  {:else}
    <RatingDial {...shared} isLeft={userSettings.value.leftHanded} />
  {/if}
{:else}
  <button
    type="button"
    class="btn h-14 w-full max-w-sm rounded-full preset-filled-primary-500 text-base"
    onclick={handleReveal}
  >
    Show answer
  </button>
{/if}
