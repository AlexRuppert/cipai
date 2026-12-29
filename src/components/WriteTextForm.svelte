<!-- What a text by AI should be like. Everything is chosen already, so one tap is enough. -->
<script lang="ts">
  import {
    AMOUNT_LABELS,
    MAX_TOPIC_LENGTH,
    SOURCE_LABELS,
    TEXT_LENGTHS,
    TOPICS,
    WordAmounts,
    wordCounts,
    WordSources,
    type TextWishes,
  } from '@/lib/reader/text-wishes'
  import {
    pointsForLength,
    suggestionAt,
    type PointsForText,
  } from '@/lib/grammar/suggest-for-text'
  import { loadPointsForText } from '@/stores/grammar-for-text'
  import { withoutDeleted } from '@/stores/tags'
  import { dismissWriting, writing } from '@/stores/written-text'
  import Bot from '@lucide/svelte/icons/bot'
  import { keepDraft, readerDrafts } from '@/stores/reader-drafts'
  import { untrack } from 'svelte'
  import ChipSection from './ChipSection.svelte'
  import FilterChip from './FilterChip.svelte'
  import GrammarForText from './GrammarForText.svelte'
  import SearchModeSwitch from './SearchModeSwitch.svelte'
  import TagChoice from './TagChoice.svelte'
  import TextKindChoice from './TextKindChoice.svelte'
  import WritingState from './WritingState.svelte'

  interface Props {
    initialWishes: Readonly<TextWishes>
    /** Ids of grammar points that are chosen already. */
    initialPoints: string[]
    /** Without points if the app or AI still has to choose them. */
    onWrite: (wishes: TextWishes, topic: string, points?: string[]) => void
    onSaveAgain: () => void
    onCancel: () => void
  }
  let { initialWishes, initialPoints, onWrite, onSaveAgain, onCancel }: Props =
    $props()

  // svelte-ignore state_referenced_locally -- changed here until the text is written
  let wishes = $state.raw<TextWishes>({
    ...initialWishes,
    ...(initialPoints.length && { grammar: 'own' }),
  })
  let topic = $state<string>(untrack(() => readerDrafts.value.topic))
  // svelte-ignore state_referenced_locally -- only how it starts
  let points = $state.raw<string[]>(initialPoints)

  /** What the app could suggest; undefined while loading, null if that failed. */
  let suggestions = $state.raw<PointsForText | null>()
  let page = $state<number>(0)

  const counts = $derived(wordCounts(wishes))
  const usesTags = $derived(counts.learning > 0 && wishes.source === 'tags')
  const tagIds = $derived(withoutDeleted(wishes.tagIds))
  const isBlocked = $derived(
    !!writing.value.isBusy ||
      !!writing.value.unsaved ||
      (usesTags && !tagIds.length),
  )

  const set = (patch: Partial<TextWishes>) => (wishes = { ...wishes, ...patch })

  async function loadSuggestions() {
    suggestions = undefined
    suggestions = await loadPointsForText()
  }

  function setGrammar(grammar: TextWishes['grammar']) {
    set({ grammar })
    // it may need the texts of all points, so not before they are of use
    const needsThem = grammar === 'suggested' || grammar === 'ai'
    if (needsThem && !suggestions) loadSuggestions()
  }
  untrack(() => setGrammar(wishes.grammar))

  /** Those on the screen, so that the text has just them. */
  function pointsShown(): string[] | undefined {
    if (wishes.grammar === 'own') return points
    if (wishes.grammar !== 'suggested' || !suggestions) return undefined
    const count = pointsForLength(wishes.length)
    return suggestionAt(suggestions.ids, count, page)
  }

  $effect(() => {
    keepDraft({ topic })
  })
</script>

{#snippet amounts(key: 'learning' | 'newWords')}
  <SearchModeSwitch
    isWide
    value={wishes[key]}
    options={WordAmounts.map((value) => ({
      value,
      label: AMOUNT_LABELS[value],
    }))}
    onChange={(amount) => set({ [key]: amount })}
  />
{/snippet}

<form
  class="animate-rise-in mx-auto flex h-full w-full max-w-2xl flex-col"
  onsubmit={(event) => {
    event.preventDefault()
    if (!isBlocked) onWrite({ ...wishes, tagIds }, topic, pointsShown())
  }}
>
  <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
    <h1 class="flex items-center gap-2 text-lg font-medium">
      <Bot class="size-5 text-violet-300" />
      Write a text for me
    </h1>
    <ChipSection title="Topic">
      <input
        bind:value={topic}
        class="input my-1 h-11 w-full text-base"
        type="text"
        maxlength={MAX_TOPIC_LENGTH}
        aria-label="Topic (optional)"
        placeholder="Topic, or empty for a surprise"
        autocomplete="off"
      />
      {#each TOPICS as suggestion (suggestion)}
        {const isOn = $derived(topic === suggestion)}
        <FilterChip {isOn} onclick={() => (topic = isOn ? '' : suggestion)}>
          {suggestion}
        </FilterChip>
      {/each}
    </ChipSection>

    <TextKindChoice kind={wishes.kind} onChange={(kind) => set({ kind })} />

    <ChipSection title="Characters, about">
      <SearchModeSwitch
        isWide
        value={String(wishes.length)}
        options={TEXT_LENGTHS.map((length) => ({
          value: String(length),
          label: String(length),
        }))}
        onChange={(length) => set({ length: Number(length) })}
      />
    </ChipSection>

    <ChipSection
      title="Words you are learning"
      aside={counts.learning ? `about ${counts.learning}` : undefined}
    >
      {@render amounts('learning')}
    </ChipSection>

    {#if counts.learning > 0}
      <div class="animate-rise-in">
        <ChipSection title="Which of them">
          {#each WordSources as source (source)}
            <FilterChip
              isOn={wishes.source === source}
              onclick={() => set({ source })}
            >
              {SOURCE_LABELS[source]}
            </FilterChip>
          {/each}
        </ChipSection>
      </div>
    {/if}
    {#if usesTags}
      <TagChoice
        chosen={wishes.tagIds}
        onChange={(tagIds) => set({ tagIds })}
      />
    {/if}

    <ChipSection
      title="New words"
      aside={counts.newWords ? `about ${counts.newWords}` : undefined}
    >
      {@render amounts('newWords')}
    </ChipSection>

    <GrammarForText
      mode={wishes.grammar}
      length={wishes.length}
      points={suggestions}
      {page}
      chosen={points}
      onMode={setGrammar}
      onOthers={() => page++}
      onRetry={loadSuggestions}
      onChoose={(chosen) => (points = chosen)}
    />

    <p class="text-xs text-surface-700-300">
      Sent to AI: the topic, these choices, names of grammar and some words that
      you know or learn.
    </p>
  </div>

  <div class="flex flex-col gap-2 border-t border-surface-300-700 p-3">
    <WritingState
      status={writing.value}
      name="your text"
      {onSaveAgain}
      onDismiss={dismissWriting}
    />
    {#if usesTags && !tagIds.length}
      <p class="text-sm opacity-70" role="status">
        Choose a tag above, or other words.
      </p>
    {/if}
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
