<!-- Lets AI choose tags for many words. Shows the run that is there, or starts one. -->
<script lang="ts">
  import type { CardFilter } from '@/lib/flashcard/filter'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { bulkTagging } from '@/stores/bulk-tagging'
  import TaggingReview from './TaggingReview.svelte'
  import TaggingStart from './TaggingStart.svelte'

  interface Props {
    /** Which words are shown. */
    query: CardFilter & { phraseQuery?: string }
    tags: TagDto.Output.Get[]
    onApplied: () => void
    onClose: () => void
  }
  let { query, tags, onApplied, onClose }: Props = $props()
</script>

{#if bulkTagging.value}
  <TaggingReview run={bulkTagging.value} {onApplied} {onClose} />
{:else}
  <TaggingStart {query} {tags} {onClose} />
{/if}
