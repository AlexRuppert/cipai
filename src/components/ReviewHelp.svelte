<!-- What the ratings mean, and the keys of the review screen. -->
<script lang="ts">
  import { DIRECTIONS, SKILLS } from '@/lib/flashcard/directions'
  import { RATINGS } from '@/lib/flashcard/rating-keys'
  import { ANSWER_COLORS, RATING_LOOKS } from '@/lib/flashcard/rating-looks'
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import BottomSheet from './BottomSheet.svelte'

  interface Props {
    onClose: () => void
  }
  let { onClose }: Props = $props()

  const ANSWERS = [
    ...new Set(
      SKILLS.flatMap(({ directions }) =>
        directions.map((direction) => DIRECTIONS[direction].answer),
      ),
    ),
  ]

  const SHORTCUTS: { keys: string[]; text: string }[] = [
    {
      keys: ['Space'],
      text: 'Show the answer; confirm, if you use the button',
    },
    {
      keys: ['1', '2', '3'],
      text: 'Again, Good, Easy for the outlined answer',
    },
    { keys: ['←', '→'], text: 'Outline the other answer' },
    { keys: ['↑', '↓'], text: 'Scroll the card' },
    { keys: ['P'], text: 'Play the word' },
    { keys: ['S'], text: 'Skip a repeated word for now' },
    { keys: ['Z'], text: 'Undo the last answer' },
    { keys: ['C'], text: 'Confirm with a button or automatically' },
    { keys: ['?'], text: 'Show this list' },
  ]
  const LIST_CLASS =
    'grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm'
</script>

<BottomSheet title="Help for reviews" {onClose}>
  <h3 class="heading pb-2 text-sm">What you rate</h3>
  <ul class="flex flex-wrap gap-2 text-sm">
    {#each ANSWERS as { name, symbol } (name)}
      <li class={['rounded-md px-3 py-1 text-white', ANSWER_COLORS[name].cap]}>
        {symbol}
        {name}
      </li>
    {/each}
  </ul>
  <h3 class="heading pt-4 pb-2 text-sm">How well you knew it</h3>
  <dl class={LIST_CLASS}>
    {#each RATINGS as rating (rating)}
      {const { label, meaning, icon: Icon, iconClass } = RATING_LOOKS[rating]}
      <dt class="flex h-8 w-20 items-center gap-2 font-medium">
        <span class="flex w-8 justify-center"><Icon class={iconClass} /></span>
        {label}
      </dt>
      <dd>{meaning}</dd>
    {/each}
    <dt class="flex h-8 w-20 items-center gap-2 font-medium">
      <span class="flex w-8 justify-center"><ArrowRight class="size-6" /></span>
      Next
    </dt>
    <dd>Confirms the ratings, if turned on at the top</dd>
  </dl>
  <p class="pt-2 text-xs opacity-70">
    The time below an icon is when the answer comes back.
  </p>
  <div class="hidden pointer-fine:block">
    <h3 class="heading pt-4 pb-2 text-sm">Keyboard</h3>
    <dl class={LIST_CLASS}>
      {#each SHORTCUTS as { keys, text } (text)}
        <dt class="flex gap-1">
          {#each keys as key (key)}
            <kbd class="kbd">{key}</kbd>
          {/each}
        </dt>
        <dd>{text}</dd>
      {/each}
    </dl>
    <p class="pt-3 text-xs opacity-70">
      For new words and practice, Space presses the main button and 1 the other
      one.
    </p>
  </div>
  {#snippet footer()}
    <button
      type="button"
      class="btn preset-tonal h-11 flex-1"
      onclick={onClose}
    >
      Close
    </button>
  {/snippet}
</BottomSheet>
