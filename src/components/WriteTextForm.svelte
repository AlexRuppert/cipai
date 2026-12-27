<!-- What a text by AI should be like. Everything is chosen already, so one tap is enough. -->
<script lang="ts">
  import { TagsApi } from '@/lib/api/tags'
  import {
    KIND_LABELS,
    LEARNING_COUNTS,
    MAX_TOPIC_LENGTH,
    NEW_WORD_COUNTS,
    SOURCE_LABELS,
    TEXT_LENGTHS,
    TextKinds,
    TOPICS,
    WordSources,
    type TextWishes,
  } from '@/lib/reader/text-wishes'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { writing } from '@/stores/written-text'
  import Bot from '@lucide/svelte/icons/bot'
  import { keepDraft, readerDrafts } from '@/stores/reader-drafts'
  import { untrack, type Snippet } from 'svelte'
  import FilterChip from './FilterChip.svelte'
  import GrammarWishes from './GrammarWishes.svelte'
  import WritingState from './WritingState.svelte'

  interface Props {
    initialWishes: Readonly<TextWishes>
    /** Ids of grammar points that are chosen already. */
    initialPoints: string[]
    onWrite: (wishes: TextWishes, topic: string, points: string[]) => void
    onSaveAgain: () => void
    onCancel: () => void
  }
  let { initialWishes, initialPoints, onWrite, onSaveAgain, onCancel }: Props =
    $props()

  // svelte-ignore state_referenced_locally -- changed here until the text is written
  let wishes = $state.raw<TextWishes>({ ...initialWishes })
  let topic = $state<string>(untrack(() => readerDrafts.value.topic))
  // svelte-ignore state_referenced_locally -- only how it starts
  let points = $state.raw<string[]>(initialPoints)
  let tags = $state.raw<TagDto.Output.Get[] | null>(null)

  const usesTags = $derived(wishes.learning > 0 && wishes.source === 'tags')
  /** Without those that were deleted since. */
  const tagIds = $derived(
    wishes.tagIds.filter((id) => !tags || tags.some((tag) => tag.id === id)),
  )
  const isBlocked = $derived(
    !!writing.value.isBusy ||
      !!writing.value.unsaved ||
      (usesTags && !tagIds.length),
  )

  const set = (patch: Partial<TextWishes>) => (wishes = { ...wishes, ...patch })

  const toggleTag = (id: number) =>
    set({
      tagIds: tagIds.includes(id)
        ? tagIds.filter((other) => other !== id)
        : [...tagIds, id],
    })

  $effect(() => {
    keepDraft({ topic })
  })

  async function loadTags() {
    tags = await TagsApi.load()
  }

  $effect(() => {
    if (usesTags) loadTags()
  })
</script>

{#snippet section(title: string, chips: Snippet)}
  <section>
    <h2 class="heading text-sm">{title}</h2>
    <div class="flex flex-wrap gap-x-1.5" role="group" aria-label={title}>
      {@render chips()}
    </div>
  </section>
{/snippet}

{#snippet numbers(values: number[], key: 'length' | 'learning' | 'newWords')}
  {#each values as value (value)}
    <FilterChip
      isOn={wishes[key] === value}
      onclick={() => set({ [key]: value })}
    >
      {value || 'None'}
    </FilterChip>
  {/each}
{/snippet}

<form
  class="animate-rise-in mx-auto flex h-full w-full max-w-2xl flex-col"
  onsubmit={(event) => {
    event.preventDefault()
    if (!isBlocked) onWrite({ ...wishes, tagIds }, topic, points)
  }}
>
  <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
    <h1 class="flex items-center gap-2 text-lg font-medium">
      <Bot class="size-5 text-violet-300" />
      Write a text for me
    </h1>
    <div>
      <input
        bind:value={topic}
        class="input h-11 w-full text-base"
        type="text"
        maxlength={MAX_TOPIC_LENGTH}
        aria-label="Topic (optional)"
        placeholder="Topic, or empty for a surprise"
        autocomplete="off"
      />
      <div class="flex flex-wrap gap-x-1.5" role="group" aria-label="Topics">
        {#each TOPICS as suggestion (suggestion)}
          {const isOn = $derived(topic === suggestion)}
          <FilterChip {isOn} onclick={() => (topic = isOn ? '' : suggestion)}>
            {suggestion}
          </FilterChip>
        {/each}
      </div>
    </div>

    {#snippet kinds()}
      {#each TextKinds as kind (kind)}
        <FilterChip isOn={wishes.kind === kind} onclick={() => set({ kind })}>
          {KIND_LABELS[kind]}
        </FilterChip>
      {/each}
    {/snippet}
    {@render section('Kind', kinds)}

    {#snippet grammar()}
      <GrammarWishes chosen={points} onChange={(chosen) => (points = chosen)} />
    {/snippet}
    {@render section('Grammar to practice', grammar)}

    {#snippet lengths()}{@render numbers(TEXT_LENGTHS, 'length')}{/snippet}
    {@render section('Characters, about', lengths)}

    {#snippet learning()}{@render numbers(
        LEARNING_COUNTS,
        'learning',
      )}{/snippet}
    {@render section('Words you are learning', learning)}

    {#if wishes.learning > 0}
      {#snippet sources()}
        {#each WordSources as source (source)}
          <FilterChip
            isOn={wishes.source === source}
            onclick={() => set({ source })}
          >
            {SOURCE_LABELS[source]}
          </FilterChip>
        {/each}
      {/snippet}
      <div class="animate-rise-in">
        {@render section('Which of them', sources)}
      </div>
    {/if}
    {#if usesTags && tags}
      {#snippet tagChips()}
        {#each tags ?? [] as tag (tag.id)}
          <FilterChip
            isOn={tagIds.includes(tag.id)}
            onclick={() => toggleTag(tag.id)}
          >
            <span class="max-w-48 truncate">
              {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
            </span>
          </FilterChip>
        {:else}
          <p class="py-2 text-sm opacity-70">You have no tags yet.</p>
        {/each}
      {/snippet}
      <div class="animate-rise-in">
        {@render section('Any of these tags', tagChips)}
      </div>
    {/if}

    {#snippet newWords()}{@render numbers(
        NEW_WORD_COUNTS,
        'newWords',
      )}{/snippet}
    {@render section('New words', newWords)}
  </div>

  <div class="flex flex-col gap-2 border-t border-surface-300-700 p-3">
    <WritingState {onSaveAgain} />
    <p class="text-xs opacity-60">
      Sent to AI: the topic, these choices and some words that you know or
      learn.
    </p>
    <div class="flex gap-2">
      <button type="button" class="btn preset-tonal h-11" onclick={onCancel}>
        {writing.value.isBusy ? 'Back' : 'Cancel'}
      </button>
      <button
        type="submit"
        class="btn preset-filled-primary-500 h-11 flex-1"
        disabled={isBlocked}
      >
        Write
      </button>
    </div>
  </div>
</form>
