<script lang="ts" module>
  import type { ReaderDto } from '@/server/api/reader/reader.schema'

  /** Kept while the user looks up a word that was not found. */
  let last: {
    text: string
    result: ReaderDto.Found | null
    readings: Record<string, number>
    chosenIds: SvelteSet<number>
  } | null = null
</script>

<script lang="ts">
  import FilterChip from '@/components/FilterChip.svelte'
  import ImportInput from '@/components/ImportInput.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import NewWordsPicker from '@/components/NewWordsPicker.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { ReaderApi } from '@/lib/api/reader'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { pushWithQueryParams } from '@/lib/query-params'
  import { createLatest } from '@/lib/search/search-state'
  import { count } from '@/lib/statistics/texts'
  import { MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
  import {
    MAX_WORD_LENGTH,
    parseWordList,
    sortWords,
  } from '@/lib/transfer/word-list'
  import { Pencil, Search } from '@lucide/svelte'
  import { SvelteSet } from 'svelte/reactivity'

  type Tab = 'new' | 'readings' | 'unknown' | 'present'

  const latestLoad = createLatest()

  let text = $state<string>(last?.text ?? '')
  let result = $state.raw<ReaderDto.Found | null>(last?.result ?? null)
  /** The chosen reading of words with several, by their text in the list. */
  let readings = $state.raw<Record<string, number>>(last?.readings ?? {})
  let chosenIds = last?.chosenIds ?? new SvelteSet<number>()
  let isEditing = $state<boolean>(!last)
  let isLoading = $state<boolean>(false)
  let tab = $state<Tab>('new')

  const list = $derived(parseWordList(text))
  const lookedUp = $derived([
    ...new Set(
      list.words
        .map((word) => word.text)
        .filter((word) => word.length <= MAX_WORD_LENGTH),
    ),
  ])
  const entries = $derived.by(() => {
    const words = new Map(result?.words.map((word) => [word.id, word]))
    return new Map(
      lookedUp.map((word, index) => [
        word,
        (result?.ids[index] ?? []).flatMap((id) => words.get(id) ?? []),
      ]),
    )
  })
  const sorted = $derived(
    sortWords(list.words, (word) => entries.get(word) ?? [], readings),
  )
  const openChoices = $derived(
    sorted.choices.filter(({ text }) => !(text in readings)).length,
  )
  const tabs = $derived<[Tab, string][]>([
    ['new', `${sorted.newWords.length} new`],
    ...(sorted.choices.length
      ? [
          [
            'readings',
            openChoices ? `${openChoices} to choose` : 'Readings',
          ] as [Tab, string],
        ]
      : []),
    ...(sorted.unknown.length
      ? [['unknown', `${sorted.unknown.length} not found`] as [Tab, string]]
      : []),
    ...(sorted.present.length
      ? [['present', `${sorted.present.length} you have`] as [Tab, string]]
      : []),
  ])
  /** A tab disappears once nothing is left in it. */
  const shownTab = $derived(tabs.some(([name]) => name === tab) ? tab : 'new')

  function keep() {
    last = { text, result, readings, chosenIds }
  }

  async function load(isFirst: boolean) {
    if (!lookedUp.length) return
    const isCurrent = latestLoad.start()
    isLoading = true
    const found = await ReaderApi.findListed(lookedUp)
    if (!isCurrent()) return
    isLoading = false
    if (!found) return
    result = found
    if (isFirst) {
      // the user picked these words already, by making the list
      for (const { id } of sorted.newWords) chosenIds.add(id)
      if (!sorted.newWords.length && sorted.choices.length) tab = 'readings'
    }
    keep()
  }

  function open(input: string) {
    text = input
    result = null
    readings = {}
    chosenIds.clear()
    tab = 'new'
    isEditing = false
    keep()
    load(true)
  }

  function choose(word: string, id: number) {
    const previous = readings[word]
    if (previous !== undefined) chosenIds.delete(previous)
    if (previous === id) {
      const { [word]: _, ...others } = readings
      readings = others
    } else {
      readings = { ...readings, [word]: id }
      chosenIds.add(id)
    }
    keep()
  }

  function change(ids: number[], changes: Partial<ReaderDto.Word>) {
    if (!result) return
    const changed = new Set(ids)
    const words = result.words.map((word) =>
      changed.has(word.id) ? { ...word, ...changes } : word,
    )
    result = { ...result, words }
    keep()
  }

  async function add(words: ReaderDto.Word[], tagNames: string[]) {
    const ids = words.map(({ id }) => id)
    if ((await FlashcardsApi.createMany(ids, tagNames)) === null) return false
    change(ids, { level: 0, hasFlashcards: true })
    return true
  }

  async function markKnown(words: ReaderDto.Word[]) {
    const ids = words.map(({ id }) => id)
    if (!(await ReaderApi.setKnown(ids, true))) return false
    change(ids, { isKnown: true })
    return true
  }

  // what was not found may have been added since
  if (last) load(!last.result)
</script>

{#snippet wordLine(word: ReaderDto.Word)}
  <span class="min-w-0 flex-1 text-left">
    <span class="flex items-baseline gap-2">
      <span class="text-xl" lang="zh">{word.charText}</span>
      <span class="truncate text-sm text-secondary-300">
        {convertPinyinToToneMarks(word.pinyinText)}
      </span>
    </span>
    <span class="block truncate text-sm opacity-70">
      {word.definitions?.join(' / ')}
    </span>
  </span>
{/snippet}

<div
  class="card preset-filled-surface-50-950 relative flex h-full flex-col overflow-hidden rounded-lg"
>
  {#if isLoading}
    <LoadingBar />
  {/if}

  {#if isEditing}
    <ImportInput
      initialText={text}
      onOpen={open}
      onCancel={text ? () => (isEditing = false) : undefined}
    />
  {:else}
    <div class="mx-auto flex w-full max-w-3xl items-start gap-1 px-2 pt-1">
      <div class="flex min-w-0 flex-1 flex-wrap gap-x-1">
        {#if result}
          {#each tabs as [name, label] (name)}
            <FilterChip isOn={shownTab === name} onclick={() => (tab = name)}>
              {label}
            </FilterChip>
          {/each}
        {/if}
      </div>
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label="Another list"
        title="Another list"
        onclick={() => (isEditing = true)}
      >
        <Pencil class="size-5" />
      </button>
    </div>

    <div class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
      {#if list.isCut || (result && list.skipped)}
        <p class="px-3 pb-1 text-sm text-amber-300">
          {#if list.isCut}
            Only the first {MAX_WORDS_AT_ONCE.toLocaleString('en')} words are used.
          {/if}
          {#if list.skipped}
            {count(list.skipped, 'line')} without Chinese characters skipped.
          {/if}
        </p>
      {/if}
      {#if !lookedUp.length && !sorted.unknown.length}
        <p class="p-8 text-center opacity-70">
          There are no Chinese characters in this list.
        </p>
      {:else if !result && lookedUp.length}
        {#if !isLoading}
          <div class="flex flex-col items-center gap-4 p-8" role="alert">
            <p class="opacity-70">The words could not be looked up.</p>
            <button
              type="button"
              class="btn preset-tonal h-11 rounded-full px-6"
              onclick={() => load(true)}
            >
              Try again
            </button>
          </div>
        {/if}
      {:else if shownTab === 'new'}
        <NewWordsPicker
          newWords={sorted.newWords.map((word) => ({ word, count: 1 }))}
          order="As in your list"
          emptyText={openChoices
            ? 'Choose which words are meant to add them.'
            : 'Nothing left to add.'}
          {chosenIds}
          onAdd={add}
          onKnown={markKnown}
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
                    onclick={() => choose(choice.text, word.id)}
                  >
                    {@render wordLine(word)}
                  </button>
                {/each}
              </div>
            {/each}
          {:else if shownTab === 'unknown'}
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
                {@render wordLine(word)}
              </div>
            {/each}
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</div>
