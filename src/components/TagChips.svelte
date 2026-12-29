<!-- The tags of the user as chips, of which any number can be on. -->
<script lang="ts">
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { tagLabel } from '@/lib/tags/arrange-tags'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    tags: TagDto.Output.Get[]
    chosen: number[]
    onChange: (chosen: number[]) => void
  }
  let { tags, chosen, onChange }: Props = $props()

  const toggle = (id: number) =>
    onChange(
      chosen.includes(id)
        ? chosen.filter((other) => other !== id)
        : [...chosen, id],
    )
</script>

{#each tags as tag (tag.id)}
  <FilterChip isOn={chosen.includes(tag.id)} onclick={() => toggle(tag.id)}>
    <span class="max-w-48 truncate">{tagLabel(tag)}</span>
  </FilterChip>
{:else}
  <p class="py-2 text-sm opacity-70">You have no tags yet.</p>
{/each}
