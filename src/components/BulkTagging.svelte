<!-- Lets AI choose tags for many words. Shows the run that is there, or starts one. -->
<script lang="ts">
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { bulkTagging } from '@/stores/bulk-tagging'
  import TaggingReview from './TaggingReview.svelte'
  import TaggingStart from './TaggingStart.svelte'

  interface Props {
    /** The words that are shown, or selected. */
    cards: FlashcardDto.Input.Cards
    tags: TagDto.Output.Get[]
    onApplied: () => void
    onClose: () => void
  }
  let { cards, tags, onApplied, onClose }: Props = $props()
</script>

{#if bulkTagging.value}
  <TaggingReview run={bulkTagging.value} {onApplied} {onClose} />
{:else}
  <TaggingStart {cards} {tags} {onClose} />
{/if}
