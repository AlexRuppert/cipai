<!-- Limits a session to tags. Open for as long as it exists; offers tags with due words. -->
<script lang="ts">
  import { toggleTag, type CardFilter } from '@/lib/flashcard/filter'
  import { countTags } from '@/lib/flashcard/session-plan'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte'
  import FilterChip from './FilterChip.svelte'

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

<Dialog
  open
  onOpenChange={({ open }) => {
    if (!open) onClose()
  }}
>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50" />
    <Dialog.Positioner
      class="fixed inset-0 z-50 flex items-end justify-center p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:items-center"
    >
      <Dialog.Content
        class="animate-rise-in card flex max-h-full w-full max-w-md flex-col gap-3 bg-surface-100-900 p-4 shadow-xl"
      >
        <Dialog.Title class="text-base font-medium">
          Review only words with these tags
        </Dialog.Title>
        <div
          class="flex min-h-0 flex-wrap gap-x-1.5 overflow-y-auto overscroll-contain"
          role="group"
          aria-label="Tags with due words"
        >
          {#each tags as { tag, count } (tag.id)}
            <FilterChip
              isOn={isChosen(tag)}
              color={tag.color}
              onclick={() => (filter = toggleTag(filter, tag.id))}
            >
              <span class="truncate">
                {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
              </span>
              <span class="opacity-70 tabular-nums">{count}</span>
            </FilterChip>
          {:else}
            <p class="text-sm opacity-70">No due word has a tag.</p>
          {/each}
        </div>
        <button
          type="button"
          class="btn preset-filled-primary-500 h-11"
          disabled={!chosen.length}
          onclick={() => onChoose(chosen)}
        >
          {#if chosen.length}
            Review {wordCount} {wordCount === 1 ? 'word' : 'words'}
          {:else}
            Choose tags
          {/if}
        </button>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>
