<!--
  Puts tiles in order: a tap moves one into the sentence or back, and dragging moves it to any place.
  Created anew for each question.
-->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { draggable, type Point } from '@/lib/drag'
  import { joinWords, type WordGroup } from '@/lib/grammar/grammar'
  import {
    misplaced,
    putInto,
    takeOut,
    type Places,
  } from '@/lib/grammar/places'
  import { shortcutKey } from '@/lib/shortcuts'
  import GrammarPlain from './GrammarPlain.svelte'
  import TrainingStep from './TrainingStep.svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    label: string
    /** The right sentence. What is not moved stays in its place. */
    groups: (WordGroup & { isMoved: boolean })[]
    /** They may have some that do not belong. */
    tiles: WordGroup[]
    nextLabel: string
    /** Whether the tiles are in a right order. */
    isRightOrder: (placed: WordGroup[]) => boolean
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    /** What is asked; `isRight` is null until it is checked. */
    children: Snippet<[isRight: boolean | null]>
    answer: Snippet<[isRight: boolean]>
  }
  let {
    label,
    groups,
    tiles,
    nextLabel,
    isRightOrder,
    onAnswer,
    onNext,
    children,
    answer,
  }: Props = $props()

  // svelte-ignore state_referenced_locally
  let places = $state.raw<Places>(
    groups.filter(({ isMoved }) => isMoved).map(() => null),
  )
  let sentence = $state<HTMLElement>()
  /** The tile that follows the finger, and the place it would go to. */
  let drag = $state.raw<{
    tile: number
    point: Point
    target: number | null
  } | null>(null)
  /** Null until it is checked. */
  let isRight = $state<boolean | null>(null)
  const isFull = $derived(places.every((tile) => tile !== null))
  /** The number of the place for each part that moves. */
  const placeOf = $derived(
    groups.map(({ isMoved }, index) =>
      isMoved ? groups.slice(0, index).filter((g) => g.isMoved).length : null,
    ),
  )
  /** By place, after a wrong answer. */
  const wrongPlaces = $derived(
    isRight === false
      ? misplaced(
          places.map((tile) => joinWords(tiles[tile!]!.words)),
          groups
            .filter(({ isMoved }) => isMoved)
            .map(({ words }) => joinWords(words)),
        )
      : [],
  )
  const TILE =
    'flex min-h-12 min-w-11 items-center justify-center rounded-lg px-2 py-1 ring-1 ring-surface-300-700 ring-inset'
  const isDoubleTap = createDoubleTapGuard()

  function put(tile: number) {
    const place = places.indexOf(null)
    if (isRight === null && place >= 0 && !places.includes(tile))
      places = putInto(places, tile, place)
  }

  /** Farther away from every place, a tile is taken out of the sentence. */
  const REACH = 60

  function placeAt({ x, y }: Point): number | null {
    const distances = [
      ...(sentence?.querySelectorAll('[data-place]') ?? []),
    ].map((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect()
      return Math.hypot(
        Math.max(left - x, 0, x - right),
        Math.max(top - y, 0, y - bottom),
      )
    })
    const nearest = Math.min(...distances)
    return nearest <= REACH ? distances.indexOf(nearest) : null
  }

  function drop(tile: number, point: Point | null) {
    drag = null
    if (!point) return
    const target = placeAt(point)
    places =
      target === null ? takeOut(places, tile) : putInto(places, tile, target)
  }

  function check() {
    if (!isFull || isRight !== null) return
    isDoubleTap()
    isRight = isRightOrder(places.map((tile) => tiles[tile!]!))
    onAnswer(isRight)
  }

  function goOn() {
    if (isRight === null) check()
    else if (!isDoubleTap()) onNext()
  }

  function handleKey(event: KeyboardEvent) {
    const key = shortcutKey(event)
    if (key === ' ') {
      event.preventDefault()
      goOn()
    } else if (tiles[Number(key) - 1]) put(Number(key) - 1)
  }
</script>

<svelte:window onkeydown={handleKey} />

{#snippet tile(
  number: number,
  isOut: boolean,
  onclick: () => void,
  isWrong = false,
)}
  {const { words: group } = $derived(tiles[number]!)}
  <button
    type="button"
    class={[
      TILE,
      isWrong ? 'bg-error-500/25 ring-error-400!' : 'bg-surface-500/15',
      'touch-none transition-opacity duration-150 select-none [-webkit-touch-callout:none] motion-reduce:transition-none',
      (isOut || drag?.tile === number) && 'opacity-20',
    ]}
    aria-label={joinWords(group) + (isWrong ? ', does not belong here' : '')}
    disabled={isOut || isRight !== null}
    {onclick}
    {@attach draggable({
      canDrag: () => !isOut && isRight === null && !drag,
      onMove: (point) =>
        (drag = { tile: number, point, target: placeAt(point) }),
      onEnd: (point) => drop(number, point),
    })}
  >
    <GrammarPlain words={group} />
  </button>
{/snippet}

{#if drag}
  <span
    class={[
      TILE,
      'pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-3/4 bg-surface-200-800 shadow-xl',
    ]}
    style:left={`${drag.point.x}px`}
    style:top={`${drag.point.y}px`}
    aria-hidden="true"
  >
    <GrammarPlain words={tiles[drag.tile]!.words} />
  </span>
{/if}

<TrainingStep {label}>
  {@render children(isRight)}
  <div
    class="flex flex-wrap items-center gap-x-1.5 gap-y-2"
    lang="zh"
    bind:this={sentence}
  >
    {#each groups as { words: group, after }, index}
      {const place = $derived(placeOf[index] ?? null)}
      {const number = $derived(place === null ? null : (places[place] ?? null))}
      <span class="flex items-center">
        {#if place === null}
          <GrammarPlain words={group} />
        {:else}
          <span
            data-place={place}
            class={[
              'flex rounded-lg',
              drag?.target === place && 'ring-2 ring-primary-400',
            ]}
          >
            {#if number === null}
              <span
                class="h-12 w-11 rounded-lg border-2 border-dashed border-surface-400"
                role="img"
                aria-label="empty"
              ></span>
            {:else}
              {#key number}
                <span class="animate-rise-in">
                  {@render tile(
                    number,
                    false,
                    () => (places = takeOut(places, number)),
                    wrongPlaces[place],
                  )}
                </span>
              {/key}
            {/if}
          </span>
        {/if}
        {#if after}
          <span class="text-[1.5rem] leading-none opacity-70">{after}</span>
        {/if}
      </span>
    {/each}
  </div>
  {#if isRight !== null}
    {@render answer(isRight)}
  {/if}
  {#snippet actions()}
    {#if isRight === null}
      <div
        class="flex w-full max-w-sm flex-wrap justify-center gap-2"
        role="group"
        aria-label="Parts"
      >
        {#each tiles as _, index}
          {@render tile(index, places.includes(index), () => put(index))}
        {/each}
      </div>
    {/if}
    <button
      type="button"
      class="btn preset-filled-primary-500 h-14 w-full max-w-sm shrink-0 rounded-full text-base"
      disabled={!isFull}
      onclick={goOn}
    >
      {isRight === null ? 'Check' : nextLabel}
    </button>
  {/snippet}
</TrainingStep>
