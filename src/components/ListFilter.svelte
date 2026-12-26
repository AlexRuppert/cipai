<!-- Limits words to lists: those chosen so far, and a picker for more. -->
<script lang="ts">
  import { toggleList, type CardFilter } from '@/lib/flashcard/filter'
  import { namesOf, type NamedList } from '@/lib/word-lists/word-lists'
  import { Plus, X } from '@lucide/svelte'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import FilterChip from './FilterChip.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import ListPicker from './ListPicker.svelte'

  interface Props {
    /** With the number of words of each, if that is known. */
    lists: (NamedList & { count?: number })[]
    /** Shows the picker directly, for dialogs. Otherwise a button opens it. */
    inline?: boolean
    filter: CardFilter
    onChange: (filter: CardFilter) => void
  }
  let { lists, inline = false, filter, onChange }: Props = $props()

  const names = $derived(namesOf(lists))
  const toggle = (id: number) => onChange(toggleList(filter, id))
</script>

{#snippet picker()}
  <ListPicker
    options={lists}
    chosenIds={filter.listIds ?? []}
    onToggle={toggle}
  />
{/snippet}

{#if inline}
  <div class="w-full min-w-0">{@render picker()}</div>
{:else if lists.length}
  <LazyPopup
    kind="popover"
    class="flex h-11 shrink-0 items-center justify-center"
    aria-label="Filter by list"
  >
    {#snippet trigger()}
      <span
        class="flex h-8 items-center gap-1.5 rounded-full bg-surface-500/10 px-3 text-sm ring-1 ring-inset ring-surface-300-700"
      >
        <Plus class="size-4" />
        List
      </span>
    {/snippet}
    <Popover.Content
      class="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg"
    >
      {@render picker()}
    </Popover.Content>
  </LazyPopup>
  {#each filter.listIds ?? [] as id (id)}
    {const name = $derived(names.get(id) ?? '')}
    <span class="animate-rise-in max-w-full shrink-0">
      <FilterChip
        isOn
        label={`Remove filter ${name}`}
        onclick={() => toggle(id)}
      >
        <span class="max-w-48 truncate">{name}</span>
        <X class="size-3.5 shrink-0" />
      </FilterChip>
    </span>
  {/each}
{/if}
