<!--
  Puts the parts of a pattern in order: a tap moves one into the sentence or back, and dragging moves it to
  any place. Some parts do not belong. Created anew for each question.
-->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { draggable, type Point } from '@/lib/drag'
  import { entryOf } from '@/lib/grammar/catalogue'
  import { joinWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { putInto, takeOut, type Places } from '@/lib/grammar/places'
  import { isRightOrder, type OrderQuestion } from '@/lib/grammar/practice'
  import { shortcutKey } from '@/lib/shortcuts'
  import GrammarAnswer from './GrammarAnswer.svelte'
  import GrammarPattern from './GrammarPattern.svelte'
  import GrammarPlain from './GrammarPlain.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: OrderQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    /** Only for a sentence that AI wrote for the user. */
    onRemove?: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext, onRemove }: Props =
    $props()

  // svelte-ignore state_referenced_locally
  let places = $state.raw<Places>(
    question.groups.filter(({ isMoved }) => isMoved).map(() => null),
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
    question.groups.map(({ isMoved }, index) =>
      isMoved
        ? question.groups.slice(0, index).filter((g) => g.isMoved).length
        : null,
    ),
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
    isRight = isRightOrder(
      question,
      places.map((tile) => question.tiles[tile!]!),
    )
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
    } else if (question.tiles[Number(key) - 1]) put(Number(key) - 1)
  }
</script>

<svelte:window onkeydown={handleKey} />

{#snippet tile(number: number, isOut: boolean, onclick: () => void)}
  {const { words: group } = $derived(question.tiles[number]!)}
  <button
    type="button"
    class={[
      TILE,
      'touch-none bg-surface-500/15 transition-opacity duration-150 select-none [-webkit-touch-callout:none] motion-reduce:transition-none',
      (isOut || drag?.tile === number) && 'opacity-20',
    ]}
    aria-label={joinWords(group)}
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
    <GrammarPlain words={question.tiles[drag.tile]!.words} />
  </span>
{/if}

<TrainingStep label="Put the parts in order">
  <div>
    <p class="heading">Put the parts in order</p>
    <p class="text-sm">Two of them do not belong. Tap or drag.</p>
    <p class="text-sm">
      <GrammarPattern
        pattern={entryOf(question.id)?.pattern ?? ''}
        isHidden={isRight === null}
      />
    </p>
  </div>
  <p class="text-lg">{question.en}</p>
  <div
    class="flex flex-wrap items-center gap-x-1.5 gap-y-2"
    lang="zh"
    bind:this={sentence}
  >
    {#each question.groups as { words: group, after }, index}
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
    <GrammarAnswer {question} {isRight} {words} {onRemove} />
  {/if}
  {#snippet actions()}
    {#if isRight === null}
      <div
        class="flex w-full max-w-sm flex-wrap justify-center gap-2"
        role="group"
        aria-label="Parts"
      >
        {#each question.tiles as _, index}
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
