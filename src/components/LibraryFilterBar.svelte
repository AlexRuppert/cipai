<!--
  One row on phones, because height is scarce: ways to add a filter or, once there is one, the
  filters that are on. Wide screens show both, and each filter is removed with one tap.
-->
<script lang="ts">
  import {
    describeConditions,
    SORT_LABELS,
    toggleTurnedOff,
    TURNED_OFF_LABELS,
    type CardFilter,
    type Sort,
  } from '@/lib/flashcard/filter'
  import type { NamedList } from '@/lib/word-lists/word-lists'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down'
  import CalendarOff from '@lucide/svelte/icons/calendar-off'
  import ListChecks from '@lucide/svelte/icons/list-checks'
  import Rows3 from '@lucide/svelte/icons/rows-3'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import X from '@lucide/svelte/icons/x'
  import { MediaQuery } from 'svelte/reactivity'
  import FilterChip from './FilterChip.svelte'
  import ListFilter from './ListFilter.svelte'
  import RemovableChip from './RemovableChip.svelte'
  import TagFilter from './TagFilter.svelte'

  interface Props {
    filter: CardFilter
    /** Of all filters that are on. */
    names: string[]
    tags: TagDto.Output.Get[]
    lists: NamedList[]
    /** How many words are excluded from review; offers to show them if there are any. */
    excluded?: number
    /** Shown if it is not the usual one. */
    sort?: Sort
    isCompact: boolean
    onChange: (filter: CardFilter) => void
    onOpenPanel: () => void
    /** Offers to switch between short rows and whole cards. */
    onToggleCompact?: () => void
    /** Offers to select several words. */
    onSelect?: () => void
  }
  let {
    filter,
    names,
    tags,
    lists,
    excluded = 0,
    sort = 'added',
    isCompact,
    onChange,
    onOpenPanel,
    onToggleCompact,
    onSelect,
  }: Props = $props()

  const ICON_BUTTON = 'btn-icon size-11 shrink-0'

  /** Tailwind's `sm`. */
  const isWide = new MediaQuery('width >= 40rem')
  /** An order that nothing else on the phone shows. */
  const order = $derived(
    sort === 'added' ? '' : `, ${SORT_LABELS[sort].toLowerCase()}`,
  )
</script>

<div class="flex items-center gap-1 px-2">
  <button
    type="button"
    class={[ICON_BUTTON, order ? 'preset-tonal-primary' : 'preset-tonal']}
    aria-label={`Filter and sort${order}`}
    title={`Filter and sort${order}`}
    aria-haspopup="dialog"
    onclick={onOpenPanel}
  >
    <SlidersHorizontal class="size-4" />
  </button>
  <div
    class="flex min-w-0 flex-1 gap-1.5 px-1 sm:flex-wrap"
    role="group"
    aria-label="Filters"
  >
    {#if names.length && !isWide.current}
      <!-- the only one can be removed here, several in the panel -->
      <span class="animate-rise-in min-w-0">
        <FilterChip
          isOn
          label={names.length === 1
            ? `Remove filter ${names[0]}`
            : `Filters: ${names.join(', ')}. Change`}
          onclick={() => (names.length === 1 ? onChange({}) : onOpenPanel())}
        >
          {#if names.length > 1}<span>{names.length}</span>{/if}
          <span class="truncate">{names.join(', ')}</span>
          {#if names.length === 1}<X class="size-3.5 shrink-0" />{/if}
        </FilterChip>
      </span>
    {:else}
      {#each describeConditions(filter) as { label, without } (label)}
        <RemovableChip
          isFirst
          text={label}
          label={`Remove filter ${label}`}
          onclick={() => onChange(without)}
        />
      {/each}
      <TagFilter {tags} {filter} {onChange} />
      <ListFilter {lists} {filter} {onChange} />
      {#if excluded > 0 && filter.turnedOff !== 'all'}
        <FilterChip
          label={`Show words excluded from review: ${excluded}`}
          onclick={() => onChange(toggleTurnedOff(filter, 'all'))}
        >
          <CalendarOff class="size-4" />
          <span class="hidden sm:inline">{TURNED_OFF_LABELS.all}</span>
          <span class="opacity-60">{excluded}</span>
        </FilterChip>
      {/if}
      {#if sort !== 'added' && isWide.current}
        <FilterChip
          label={`Order: ${SORT_LABELS[sort]}. Change`}
          onclick={onOpenPanel}
        >
          <ArrowUpDown class="size-3.5" />
          {SORT_LABELS[sort]}
        </FilterChip>
      {/if}
    {/if}
  </div>
  {#if names.length > 1}
    <button
      type="button"
      class={[ICON_BUTTON, 'animate-rise-in opacity-60 hover:preset-tonal']}
      aria-label="Clear filters"
      title="Clear filters"
      onclick={() => onChange({})}
    >
      <X class="size-4" />
    </button>
  {/if}
  {#if onToggleCompact}
    <button
      type="button"
      class={[
        ICON_BUTTON,
        'transition-colors motion-reduce:transition-none',
        isCompact ? 'preset-tonal-primary' : 'opacity-60 hover:preset-tonal',
      ]}
      aria-label="Compact rows"
      title="Compact rows"
      aria-pressed={isCompact}
      onclick={onToggleCompact}
    >
      <Rows3 class="size-5" />
    </button>
  {/if}
  {#if onSelect}
    <button
      type="button"
      class={[ICON_BUTTON, 'hover:preset-tonal']}
      aria-label="Select several words"
      title="Select several words"
      onclick={onSelect}
    >
      <ListChecks class="size-5" />
    </button>
  {/if}
</div>
