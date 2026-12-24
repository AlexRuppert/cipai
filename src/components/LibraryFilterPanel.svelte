<!-- Open for as long as it exists. Every choice applies at once, behind the panel. -->
<script lang="ts">
  import { SKILLS } from '@/lib/flashcard/directions'
  import {
    changeFilter,
    isFiltered,
    OFTEN_FORGOTTEN,
    SORT_LABELS,
    SORTS,
    toggleLevel,
    toggleTag,
    toggleUntagged,
    type CardFilter,
    type Sort,
  } from '@/lib/flashcard/filter'
  import { LEVEL_COLORS, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import { SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { SlidersHorizontal } from '@lucide/svelte'
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'
  import FilterChip from './FilterChip.svelte'
  import SaveFileButton from './SaveFileButton.svelte'

  interface Props {
    filter: CardFilter
    tags: TagDto.Output.Get[]
    /** Without it, the order is fixed: by the next review. */
    sort?: Sort
    /** How many words are shown, or null while that is not known. */
    total: number | null
    onChange: (filter: CardFilter) => void
    onSort: (sort: Sort) => void
    /** Offers to change the skills of all words that are shown. */
    onChooseSkills?: () => void
    /** Offers all words that are shown as a file for Anki. */
    onLoadFile?: () => Promise<File | null>
    onClose: () => void
  }
  let {
    filter,
    tags,
    sort,
    total,
    onChange,
    onSort,
    onChooseSkills,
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
        class="animate-rise-in card flex max-h-full w-full max-w-md flex-col overflow-hidden bg-surface-100-900 shadow-xl"
      >
        <Dialog.Title class="sr-only">Filter and sort</Dialog.Title>
        <div
          class="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-2 overflow-y-auto overscroll-contain px-4 pt-4"
        >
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
          {@render section(
            'How well known',
            'By the weakest answer. New words were never reviewed.',
            levels,
          )}

          {#snippet skills()}
            <FilterChip
              isOn={!filter.skill}
              onclick={() => set({ skill: undefined })}
            >
              Any
            </FilterChip>
            {#each SKILLS as { name } (name)}
              {const Icon = $derived(SKILL_ICONS[name])}
              <FilterChip
                isOn={filter.skill === name}
                onclick={() => set({ skill: name })}
              >
                <Icon class="size-4" />
                {name}
              </FilterChip>
            {/each}
          {/snippet}
          {@render section(
            'Skill',
            sort
              ? 'Looks only at this skill, in words that already practice it.'
              : 'Looks only at this skill, in words where it comes up.',
            skills,
          )}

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
            {#snippet tagChips()}
              {#each tags as tag (tag.id)}
                <FilterChip
                  isOn={filter.tagIds?.includes(tag.id) ?? false}
                  color={tag.color}
                  onclick={() => onChange(toggleTag(filter, tag.id))}
                >
                  <span class="truncate">
                    {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
                  </span>
                </FilterChip>
              {/each}
            {/snippet}
            {@render section('Tags', '', tagChips)}
          {/if}

          {#if onChooseSkills}
            <button
              type="button"
              class="btn preset-tonal mb-3 h-11 justify-self-start text-sm"
              disabled={!total}
              onclick={onChooseSkills}
            >
              <SlidersHorizontal class="size-4" />
              Turn skills on or off for {total === 1
                ? 'this word'
                : `these ${total ?? ''} words`}
            </button>
          {/if}
          {#if onLoadFile}
            {#key filter}
              <SaveFileButton
                class="mb-3 justify-self-start"
                label={`Export ${total === 1 ? 'this word' : `these ${total ?? ''} words`} for Anki`}
                disabled={!total}
                load={onLoadFile}
              />
            {/key}
          {/if}
        </div>
        <footer class="flex gap-2 border-t border-surface-300-700 p-3">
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
        </footer>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>
