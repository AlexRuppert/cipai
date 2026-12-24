<!-- Limits a session by HSK level and tags. Open for as long as it exists; offers what due words have. -->
<script lang="ts">
  import {
    describeConditions,
    describeTags,
    isFiltered,
    matchesHsk,
    matchesTags,
    toggleHsk,
    type CardFilter,
  } from '@/lib/flashcard/filter'
  import { countHsk, countTags } from '@/lib/flashcard/session-plan'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import BottomSheet from './BottomSheet.svelte'
  import FilterChip from './FilterChip.svelte'
  import TagFilter from './TagFilter.svelte'

  type Card = FlashcardDto.Output.Get

  interface Props {
    /** All cards with something due. */
    cards: Card[]
    /** Gets the filter and how it is called on the screen. */
    onChoose: (filter: CardFilter, names: string[]) => void
    onClose: () => void
  }
  let { cards, onChoose, onClose }: Props = $props()

  let filter = $state.raw<CardFilter>({})
  const hasHsk = (card: Card) => matchesHsk(card.phrase.hsk, filter)
  const hasTags = (card: Card) =>
    matchesTags(
      card.tags.map(({ id }) => id),
      filter,
    )

  const tags = $derived(countTags(cards).map(({ tag }) => tag))
  const levels = $derived(countHsk(cards))
  const matching = $derived(
    cards.filter((card) => hasHsk(card) && hasTags(card)),
  )
  // the numbers of one kind follow what is chosen of the other
  const levelCounts = $derived(
    new Map(
      countHsk(cards.filter(hasTags)).map(({ level, count }) => [level, count]),
    ),
  )
  /** If a word needs all tags, only those that leave some words. */
  const tagOptions = $derived(
    countTags(filter.allTags ? matching : cards.filter(hasHsk)).map(
      ({ tag, count }) => ({ ...tag, count }),
    ),
  )
  const hasChosen = $derived(isFiltered(filter))
  const names = $derived([
    ...describeConditions(filter).map(({ label }) => label),
    ...describeTags(filter, tags),
  ])
</script>

<BottomSheet title="Review only some words" {onClose}>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-2">
    {#if levels.length}
      <section>
        <h3 class="text-sm font-medium">HSK level</h3>
        <div
          class="flex flex-wrap gap-x-1.5"
          role="group"
          aria-label="HSK levels with due words"
        >
          {#each levels as { level } (level)}
            {const count = $derived(levelCounts.get(level) ?? 0)}
            <FilterChip
              isOn={filter.hsk?.includes(level) ?? false}
              label={`HSK ${level}, ${count} due`}
              onclick={() => (filter = toggleHsk(filter, level))}
            >
              {level}
              <span class="text-xs tabular-nums opacity-70">{count}</span>
            </FilterChip>
          {/each}
        </div>
      </section>
    {/if}
    {#if tags.length}
      <section>
        <h3 class="text-sm font-medium">Tags</h3>
        <div role="group" aria-label="Tags with due words">
          <TagFilter
            inline
            {tags}
            options={tagOptions}
            {filter}
            onChange={(next) => (filter = next)}
          />
        </div>
      </section>
    {/if}
    {#if !levels.length && !tags.length}
      <p class="text-sm opacity-70">No due word has a tag or an HSK level.</p>
    {/if}
  </div>
  {#snippet footer()}
    <button
      type="button"
      class="btn preset-filled-primary-500 h-11 flex-1"
      disabled={!hasChosen || !matching.length}
      onclick={() => onChoose(filter, names)}
    >
      {#if hasChosen}
        Review {matching.length} {matching.length === 1 ? 'word' : 'words'}
      {:else}
        Choose words
      {/if}
    </button>
  {/snippet}
</BottomSheet>
