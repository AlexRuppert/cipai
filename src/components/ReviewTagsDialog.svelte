<!-- Limits a session to tags. Open for as long as it exists; offers tags with due words. -->
<script lang="ts">
  import type { CardFilter } from '@/lib/flashcard/filter'
  import { countTags } from '@/lib/flashcard/session-plan'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import BottomSheet from './BottomSheet.svelte'
  import TagChips from './TagChips.svelte'

  interface Props {
    /** All cards with something due. */
    cards: FlashcardDto.Output.Get[]
    onChoose: (tags: TagDto.Output.Get[]) => void
    onClose: () => void
  }
  let { cards, onChoose, onClose }: Props = $props()

  let filter = $state.raw<CardFilter>({})
  const tags = $derived(countTags(cards))
  const isChosen = (tag: { id: number }) =>
    filter.tagIds?.includes(tag.id) ?? false
  const chosen = $derived(
    tags.filter(({ tag }) => isChosen(tag)).map(({ tag }) => tag),
  )
  const wordCount = $derived(
    cards.filter((card) => card.tags.some(isChosen)).length,
  )
</script>

<BottomSheet title="Review only words with these tags" {onClose}>
  <div
    class="flex flex-wrap gap-x-1.5"
    role="group"
    aria-label="Tags with due words"
  >
    <TagChips
      tags={tags.map(({ tag }) => tag)}
      counts={tags.map(({ count }) => count)}
      {filter}
      onChange={(next) => (filter = next)}
    />
  </div>
  {#if !tags.length}
    <p class="text-sm opacity-70">No due word has a tag.</p>
  {/if}
  {#snippet footer()}
    <button
      type="button"
      class="btn preset-filled-primary-500 h-11 flex-1"
      disabled={!chosen.length}
      onclick={() => onChoose(chosen)}
    >
      {#if chosen.length}
        Review {wordCount} {wordCount === 1 ? 'word' : 'words'}
      {:else}
        Choose tags
      {/if}
    </button>
  {/snippet}
</BottomSheet>
