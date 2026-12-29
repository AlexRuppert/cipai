<!-- Open for as long as it exists. Every choice applies at once, behind the panel. -->
<script lang="ts">
  import { count } from '@/lib/count'
  import { SKILLS } from '@/lib/flashcard/directions'
  import {
    changeFilter,
    chooseSkill,
    HSK_LEVELS,
    isFiltered,
    OFTEN_FORGOTTEN,
    SORT_LABELS,
    SORTS,
    toggleHsk,
    toggleLevel,
    toggleTurnedOff,
    toggleUntagged,
    TURNED_OFF,
    TURNED_OFF_LABELS,
    type CardFilter,
    type Sort,
  } from '@/lib/flashcard/filter'
  import { LEVEL_COLORS, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import { SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import type { NamedList } from '@/lib/word-lists/word-lists'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import BottomSheet from './BottomSheet.svelte'
  import ChipSection from './ChipSection.svelte'
  import FilterChip from './FilterChip.svelte'
  import ListFilter from './ListFilter.svelte'
  import TagFilter from './TagFilter.svelte'

  interface Props {
    filter: CardFilter
    tags: TagDto.Output.Get[]
    lists: NamedList[]
    /** Without it, the order is fixed: by the next review. */
    sort?: Sort
    /** How many words are shown, or null while that is not known. */
    total: number | null
    onChange: (filter: CardFilter) => void
    onSort: (sort: Sort) => void
    onClose: () => void
  }
  let { filter, tags, lists, sort, total, onChange, onSort, onClose }: Props =
    $props()

  const set = (patch: CardFilter) => onChange(changeFilter(filter, patch))
</script>

<BottomSheet title="Filter and sort" {onClose}>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-2">
    <ChipSection
      title="How well known"
      hint="Counts the weakest answer."
      level={3}
    >
      {#each LEVEL_NAMES as name, level (name)}
        <FilterChip
          isOn={filter.levels?.includes(level) ?? false}
          onclick={() => onChange(toggleLevel(filter, level))}
        >
          {#if LEVEL_COLORS[level]}
            <span
              class={['size-2 rounded-full', LEVEL_COLORS[level]]}
              aria-hidden="true"
            ></span>
          {/if}
          {name}
        </FilterChip>
      {/each}
    </ChipSection>

    <ChipSection title="Skill" hint="Looks only at this skill." level={3}>
      <FilterChip
        isOn={!filter.skill}
        onclick={() => onChange(chooseSkill(filter))}
      >
        Any
      </FilterChip>
      {#each SKILLS as { name } (name)}
        {const Icon = $derived(SKILL_ICONS[name])}
        <FilterChip
          isOn={filter.skill === name}
          onclick={() => onChange(chooseSkill(filter, name))}
        >
          <Icon class="size-4" />
          {name}
        </FilterChip>
      {/each}
    </ChipSection>

    <ChipSection title="Not reviewed" level={3}>
      {#each TURNED_OFF as value (value)}
        <!-- nothing excluded is ever scheduled -->
        {#if value !== 'all' || sort}
          <FilterChip
            isOn={filter.turnedOff === value}
            onclick={() => onChange(toggleTurnedOff(filter, value))}
          >
            {TURNED_OFF_LABELS[value]}
          </FilterChip>
        {/if}
      {/each}
    </ChipSection>

    <ChipSection title="HSK level" level={3}>
      {#each HSK_LEVELS as level (level)}
        <FilterChip
          isOn={filter.hsk?.includes(level) ?? false}
          label={`HSK ${level}`}
          onclick={() => onChange(toggleHsk(filter, level))}
        >
          {level}
        </FilterChip>
      {/each}
    </ChipSection>

    <ChipSection title="Only" level={3}>
      <FilterChip
        isOn={filter.oftenForgotten ?? false}
        label={`Often forgotten, at least ${OFTEN_FORGOTTEN} times`}
        onclick={() => set({ oftenForgotten: !filter.oftenForgotten })}
      >
        Often forgotten
      </FilterChip>
      <FilterChip
        isOn={filter.ai ?? false}
        label="AI entries"
        onclick={() => set({ ai: !filter.ai })}
      >
        AI entries
      </FilterChip>
      <FilterChip
        isOn={filter.untagged ?? false}
        onclick={() => onChange(toggleUntagged(filter))}
      >
        Untagged
      </FilterChip>
    </ChipSection>

    {#if sort}
      <ChipSection title="Order" level={3}>
        {#each SORTS as value (value)}
          <FilterChip isOn={sort === value} onclick={() => onSort(value)}>
            {SORT_LABELS[value]}
          </FilterChip>
        {/each}
      </ChipSection>
    {/if}

    {#if tags.length}
      <ChipSection title="Tags" level={3}>
        <TagFilter inline {tags} {filter} {onChange} />
      </ChipSection>
    {/if}

    {#if lists.length}
      <ChipSection title="Lists" level={3}>
        <ListFilter inline {lists} {filter} {onChange} />
      </ChipSection>
    {/if}
  </div>
  {#snippet footer()}
    <button
      type="button"
      class="btn preset-tonal h-11"
      disabled={!isFiltered(filter)}
      onclick={() => onChange({})}
    >
      Clear filters
    </button>
    <Dialog.CloseTrigger
      class="btn preset-filled-primary-500 h-11 min-w-0 flex-1"
    >
      {#if total === null}
        Show words
      {:else}
        Show {count(total, 'word')}
      {/if}
    </Dialog.CloseTrigger>
  {/snippet}
</BottomSheet>
