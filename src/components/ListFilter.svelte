<!-- Limits words to lists: those chosen so far, and a picker for more. -->
<script lang="ts">
  import { toggleList, type CardFilter } from '@/lib/flashcard/filter'
  import { namesOf, type NamedList } from '@/lib/word-lists/word-lists'
  import Plus from '@lucide/svelte/icons/plus'
  import { ACTION_BUTTON } from './ActionButton.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import ListPicker from './ListPicker.svelte'
  import PopoverCard from './PopoverCard.svelte'
  import RemovableChip from './RemovableChip.svelte'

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
  <LazyPopup kind="popover" class={ACTION_BUTTON} aria-label="Filter by list">
    {#snippet trigger()}
      <Plus class="size-4" />
      List
    {/snippet}
    <PopoverCard>{@render picker()}</PopoverCard>
  </LazyPopup>
  {#each filter.listIds ?? [] as id (id)}
    {const name = $derived(names.get(id) ?? '')}
    <RemovableChip
      isFirst
      text={name}
      label={`Remove filter ${name}`}
      onclick={() => toggle(id)}
    />
  {/each}
{/if}
