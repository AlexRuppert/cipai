<!-- The words of a list, sorted into tabs by what can be done with them. -->
<script lang="ts" module>
  export type ListTab = 'all' | 'new' | 'readings' | 'unknown' | 'present'
</script>

<script lang="ts">
  import { MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
  import { pushWithQueryParams } from '@/lib/query-params'
  import type { SortedList } from '@/lib/transfer/word-list'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import Search from '@lucide/svelte/icons/search'
  import type { Snippet } from 'svelte'
  import type { SvelteSet } from 'svelte/reactivity'
  import FilterChip from './FilterChip.svelte'
  import NewWordsPicker from './NewWordsPicker.svelte'
  import WordLines from './WordLines.svelte'

  type Word = ReaderDto.Word

  interface Props {
    /** Null until the words were looked up. */
    sorted: SortedList<Word> | null
    tab: ListTab
    /** The chosen reading of words with several, by their text in the list. */
    readings: Record<string, number>
    chosenIds: SvelteSet<number>
    /** Offers to choose this many new words with one tap. */
    nextWords?: number
    /** How the new words are sorted. */
    order?: string
    /** After the last new word. */
    afterNew?: Snippet
    onChoose: (text: string, id: number) => void
    onAdd: (words: Word[], tagNames: string[]) => Promise<boolean>
    onKnown: (words: Word[]) => Promise<boolean>
    /** Buttons after the tabs. */
    actions?: Snippet
    /** Between the tabs and the words. */
    hint?: Snippet
    /** A tab with all words, before the others. */
    all?: { count: number; content: Snippet }
    /** Above the words that the dictionary lacks. */
    aboveUnknown?: Snippet
  }
  let {
    sorted,
    tab = $bindable(),
    readings,
    chosenIds,
    nextWords,
    order = 'As in your list',
    afterNew,
    onChoose,
    onAdd,
    onKnown,
    actions,
    hint,
    all,
    aboveUnknown,
  }: Props = $props()

  const openChoices = $derived(
    sorted?.choices.filter(({ text }) => !(text in readings)).length ?? 0,
  )
  const tabs = $derived.by((): [ListTab, string][] => {
    if (!sorted) return []
    const { newWords, choices, unknown, present } = sorted
    const tabs: [ListTab, string, boolean][] = [
      ['all', `All ${all?.count}`, !!all],
      ['new', `${newWords.length} new`, true],
      [
        'readings',
        openChoices ? `${openChoices} to choose` : 'Readings',
        choices.length > 0,
      ],
      ['unknown', `${unknown.length} not found`, unknown.length > 0],
      ['present', `${present.length} you have`, present.length > 0],
    ]
    return tabs.flatMap(([name, label, isShown]) =>
      isShown ? [[name, label] as [ListTab, string]] : [],
    )
  })
  /** A tab disappears once nothing is left in it. */
  const shownTab = $derived(
    tabs.some(([name]) => name === tab) ? tab : all ? 'all' : 'new',
  )
</script>

<div class="mx-auto flex w-full max-w-3xl items-start gap-1 px-2 pt-1">
  <div class="flex min-w-0 flex-1 flex-wrap gap-x-1">
    {#each tabs as [name, label] (name)}
      <FilterChip isOn={shownTab === name} onclick={() => (tab = name)}>
        {label}
      </FilterChip>
    {/each}
  </div>
  {@render actions?.()}
</div>

<div class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
  {@render hint?.()}
  {#if !sorted}
    <!-- the parent says why -->
  {:else if shownTab === 'all'}
    {@render all?.content()}
  {:else if shownTab === 'new'}
    <NewWordsPicker
      newWords={sorted.newWords
        .slice(0, MAX_WORDS_AT_ONCE)
        .map((word) => ({ word, count: 1 }))}
      order={sorted.newWords.length > MAX_WORDS_AT_ONCE
        ? `The first ${MAX_WORDS_AT_ONCE.toLocaleString('en')}`
        : order}
      emptyText={openChoices
        ? 'Choose which words are meant to add them.'
        : 'Nothing left to add.'}
      {nextWords}
      after={afterNew}
      {chosenIds}
      {onAdd}
      {onKnown}
    />
  {:else}
    <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
      {#if shownTab === 'readings'}
        <p class="pb-1 text-sm opacity-60">
          Written the same, but different words. Tap the one you mean.
        </p>
        {#each sorted.choices as choice (choice.text)}
          <div
            class="mb-3 overflow-hidden rounded-lg border border-surface-300-700"
            role="group"
            aria-label={choice.text}
          >
            {#each choice.readings as word (word.id)}
              <button
                type="button"
                class={[
                  'flex min-h-14 w-full items-center px-3 py-1 transition-colors duration-150 motion-reduce:transition-none',
                  readings[choice.text] === word.id && 'bg-primary-500/25',
                ]}
                aria-pressed={readings[choice.text] === word.id}
                onclick={() => onChoose(choice.text, word.id)}
              >
                <WordLines {word} />
              </button>
            {/each}
          </div>
        {/each}
      {:else if shownTab === 'unknown'}
        {@render aboveUnknown?.()}
        <p class="pb-1 text-sm opacity-60">
          Not in the dictionary. Tap one to search for it or its parts. Your
          list stays here.
        </p>
        {#each sorted.unknown as word (word)}
          <button
            type="button"
            class="flex min-h-11 w-full items-center gap-3 py-1 text-left"
            onclick={() => pushWithQueryParams('/search', { q: word })}
          >
            <span class="min-w-0 flex-1 text-xl wrap-anywhere" lang="zh">
              {word}
            </span>
            <Search class="size-4 shrink-0 opacity-60" />
          </button>
        {/each}
      {:else}
        <p class="pb-1 text-sm opacity-60">
          In your library or marked as known. Nothing changes for them.
        </p>
        {#each sorted.present as word (word.id)}
          <div
            class="flex min-h-14 items-center [contain-intrinsic-height:3.5rem] [content-visibility:auto]"
          >
            <WordLines {word} />
          </div>
        {/each}
      {/if}
    </div>
  {/if}
</div>
