<!-- The tags of a filter, each on or off. -->
<script lang="ts">
  import { toggleTag, type CardFilter } from '@/lib/flashcard/filter'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    tags: TagDto.Output.Get[]
    /** How many words each tag has, in the same order. */
    counts?: number[]
    filter: CardFilter
    onChange: (filter: CardFilter) => void
  }
  let { tags, counts, filter, onChange }: Props = $props()
</script>

{#each tags as tag, index (tag.id)}
  <FilterChip
    isOn={filter.tagIds?.includes(tag.id) ?? false}
    color={tag.color}
    onclick={() => onChange(toggleTag(filter, tag.id))}
  >
    <span class="max-w-48 truncate">
      {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
    </span>
    {#if counts}
      <span class="opacity-70 tabular-nums">{counts[index]}</span>
    {/if}
  </FilterChip>
{/each}
