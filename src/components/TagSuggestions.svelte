<!-- The line above all tags, with those that AI suggests for one word. -->
<script lang="ts">
  import { tagLabel } from '@/lib/tags/arrange-tags'
  import { includesTag, type KnownTag } from '@/lib/tags/tagging'
  import {
    rejectedTags,
    rejectTags,
    suggestTags,
    tagSuggestions,
    type TaggedPhrase,
  } from '@/stores/tag-suggestions'
  import Plus from '@lucide/svelte/icons/plus'
  import X from '@lucide/svelte/icons/x'
  import AiAskButton from './AiAskButton.svelte'
  import AiProblem from './AiProblem.svelte'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    phrase: TaggedPhrase
    /** Those that the word has. */
    tags: { name: string }[]
    isDisabled?: boolean
    onTake: (tag: KnownTag) => unknown
  }
  let { phrase, tags, isDisabled = false, onTake }: Props = $props()

  const MAX_SHOWN = 3

  const suggestions = $derived(tagSuggestions(phrase))
  const offered = $derived(
    suggestions?.tags
      ?.filter(
        ({ id, name }) =>
          !includesTag(tags, name) &&
          (id !== undefined || !rejectedTags.value.includes(name)),
      )
      .slice(0, MAX_SHOWN),
  )
</script>

<div class="flex items-center justify-between gap-2 pl-2">
  <p class="heading text-sm">All tags</p>
  <AiAskButton
    label="Suggest tags"
    class="text-sm"
    isBusy={suggestions?.isLoading}
    onclick={() => suggestTags(phrase)}
  />
</div>
<div class="px-2" role="status">
  {#if suggestions?.needsKey || suggestions?.error}
    <AiProblem status={suggestions} />
  {:else if offered?.length}
    <div class="animate-rise-in flex flex-wrap gap-x-1.5">
      {#each offered as tag (tag.name)}
        <span class="flex max-w-full items-center">
          <FilterChip
            label={tag.id === undefined
              ? `Create and add ${tag.name}`
              : `Add ${tag.name}`}
            color={tag.color}
            {isDisabled}
            onclick={() => onTake(tag)}
          >
            <Plus class="size-3.5 shrink-0" />
            <span class="truncate">
              {tagLabel(tag)}
            </span>
            {#if tag.id === undefined}
              <span class="text-xs text-violet-200">new</span>
            {/if}
          </FilterChip>
          {#if tag.id === undefined}
            <button
              type="button"
              class="btn-icon size-11 shrink-0 opacity-60"
              aria-label={`Do not suggest ${tag.name} again`}
              title={`Do not suggest ${tag.name} again`}
              onclick={() => rejectTags([tag.name])}
            >
              <X class="size-3.5" />
            </button>
          {/if}
        </span>
      {/each}
    </div>
  {:else if suggestions?.tags && !suggestions.tags.length}
    <p class="animate-rise-in pb-2 text-sm opacity-60">No tag fits well.</p>
  {:else if offered}
    <p class="pb-2 text-sm opacity-60">No other suggestions.</p>
  {/if}
</div>
