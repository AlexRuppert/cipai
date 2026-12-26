<!-- Open for as long as it exists. Every choice applies at once, behind the panel. -->
<script lang="ts">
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
  import {
    CalendarOff,
    CalendarPlus,
    SlidersHorizontal,
    Sparkles,
  } from '@lucide/svelte'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'
  import BottomSheet from './BottomSheet.svelte'
  import FilterChip from './FilterChip.svelte'
  import SaveFileButton from './SaveFileButton.svelte'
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
    /** Offers to change the skills of all words that are shown. */
    onChooseSkills?: () => void
    /** Offers to exclude them from review, or to include them if they are excluded. */
    onToggleReview?: () => void
    /** Offers to let AI choose tags for them. */
    onTag?: () => void
    /** Offers all words that are shown as a file for Anki. */
    onLoadFile?: () => Promise<File | null>
    onClose: () => void
  }
  let {
    filter,
    tags,
    lists,
    sort,
    total,
    onChange,
    onSort,
    onChooseSkills,
    onToggleReview,
    onTag,
    onLoadFile,
    onClose,
  }: Props = $props()

  const set = (patch: CardFilter) => onChange(changeFilter(filter, patch))
</script>

{#snippet section(title: string, hint: string, chips: Snippet)}
  <section>
    <h3 class="text-sm font-medium">{title}</h3>
    {#if hint}
      <p class="text-xs opacity-60">{hint}</p>
    {/if}
    <div class="flex flex-wrap gap-x-1.5" role="group" aria-label={title}>
      {@render chips()}
    </div>
  </section>
{/snippet}

<BottomSheet title="Filter and sort" {onClose}>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-2">
    {#snippet levels()}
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
    {/snippet}
    {@render section('How well known', 'Counts the weakest answer.', levels)}

    {#snippet skills()}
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
    {/snippet}
    {@render section('Skill', 'Looks only at this skill.', skills)}

    {#snippet turnedOff()}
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
    {/snippet}
    {@render section('Not reviewed', '', turnedOff)}

    {#snippet hsk()}
      {#each HSK_LEVELS as level (level)}
        <FilterChip
          isOn={filter.hsk?.includes(level) ?? false}
          label={`HSK ${level}`}
          onclick={() => onChange(toggleHsk(filter, level))}
        >
          {level}
        </FilterChip>
      {/each}
    {/snippet}
    {@render section('HSK level', '', hsk)}

    {#snippet more()}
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
    {/snippet}
    {@render section('Only', '', more)}

    {#if sort}
      {#snippet sorts()}
        {#each SORTS as value (value)}
          <FilterChip isOn={sort === value} onclick={() => onSort(value)}>
            {SORT_LABELS[value]}
          </FilterChip>
        {/each}
      {/snippet}
      {@render section('Order', '', sorts)}
    {/if}

    {#if tags.length}
      {#snippet tagFilter()}
        <TagFilter inline {tags} {filter} {onChange} />
      {/snippet}
      {@render section('Tags', '', tagFilter)}
    {/if}

    {#if lists.length}
      {#snippet listFilter()}
        <ListFilter inline {lists} {filter} {onChange} />
      {/snippet}
      {@render section('Lists', '', listFilter)}
    {/if}

    {#if onChooseSkills && onLoadFile}
      <section class="mt-2 border-t border-surface-500/20 pt-3 pb-1">
        <h3 class="pb-2 text-sm font-medium">
          With {total === 1 ? 'this word' : `these ${total ?? ''} words`}
        </h3>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="btn preset-tonal h-11 text-sm"
            disabled={!total}
            onclick={onChooseSkills}
          >
            <SlidersHorizontal class="size-4" />
            Choose skills
          </button>
          <button
            type="button"
            class="btn preset-tonal h-11 text-sm"
            disabled={!total}
            onclick={onToggleReview}
          >
            {#if filter.turnedOff === 'all'}
              <CalendarPlus class="size-4" />
              Include in review
            {:else}
              <CalendarOff class="size-4" />
              Exclude from review
            {/if}
          </button>
          <button
            type="button"
            class="btn preset-tonal h-11 text-sm text-violet-200"
            disabled={!total}
            onclick={onTag}
          >
            <Sparkles class="size-4" />
            Tag with AI
          </button>
          {#key filter}
            <SaveFileButton
              label="Export for Anki"
              disabled={!total}
              load={onLoadFile}
            />
          {/key}
        </div>
      </section>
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
        Show {total} {total === 1 ? 'word' : 'words'}
      {/if}
    </Dialog.CloseTrigger>
  {/snippet}
</BottomSheet>
