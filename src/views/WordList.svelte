<script lang="ts">
  import ChoiceSheet from '@/components/ChoiceSheet.svelte'
  import ConfirmDialog from '@/components/ConfirmDialog.svelte'
  import FilterChip from '@/components/FilterChip.svelte'
  import ListDialog from '@/components/ListDialog.svelte'
  import ListedWords, { type ListTab } from '@/components/ListedWords.svelte'
  import ListLookup from '@/components/ListLookup.svelte'
  import ListRows, { type ListRow } from '@/components/ListRows.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { WordListsApi } from '@/lib/api/word-lists'
  import { planPath } from '@/lib/flashcard/session-plan'
  import { parseQueryString } from '@/lib/query-params'
  import { createLatest } from '@/lib/search/search-state'
  import { LookedUp } from '@/lib/transfer/looked-up.svelte'
  import { entryOf, sortWords, type ListedWord } from '@/lib/transfer/word-list'
  import { fullName } from '@/lib/word-lists/word-lists'
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import { library } from '@/stores/library'
  import { lookedUpCount } from '@/stores/list-lookup'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import {
    ChevronDown,
    LibraryBig,
    Pencil,
    Plus,
    SquareLibrary,
  } from '@lucide/svelte'
  import { push, replace, router } from 'svelte-spa-router'
  import { untrack } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'

  type Word = WordListDto.Output.Word

  interface Props {
    params?: { id: string }
  }
  let { params }: Props = $props()

  const NEXT_WORDS = 10
  const ALL_SECTIONS = 'All sections'

  const lookedUp = new LookedUp()
  const chosenIds = new SvelteSet<number>()
  const latest = createLatest()
  const latestDue = createLatest()

  let words = $state.raw<Word[] | null>(null)
  let isGone = $state<boolean>(false)
  let hasFailed = $state<boolean>(false)
  let isLoading = $state<boolean>(true)
  let readings = $state.raw<Record<string, number>>({})
  let tab = $state<ListTab>('all')
  let due = $state<number>(0)
  let isEditing = $state<boolean>(false)
  let isChoosingSection = $state<boolean>(false)
  let removing = $state.raw<Word | null>(null)

  const listId = $derived(Number(params?.id))
  const list = $derived(wordLists.value?.find(({ id }) => id === listId))
  const sections = $derived(
    wordLists.value?.filter(({ parentId }) => parentId === listId) ?? [],
  )
  const section = $derived.by(() => {
    const wanted = Number(parseQueryString(router.querystring).get('section'))
    return sections.find(({ id }) => id === wanted)
  })
  /** What is shown: the section, or the list with all of them. */
  const shown = $derived(section ?? list)
  const shownId = $derived(shown?.id)
  const shownName = $derived(
    section ? fullName(section.name, list?.name) : (list?.name ?? ''),
  )

  /** Those of the list itself, then section by section. */
  const shownWords = $derived.by(() => {
    if (!words) return []
    if (section) return words.filter((word) => word.listId === section.id)
    const byList = Map.groupBy(words, (word) => word.listId)
    return [listId, ...sections.map(({ id }) => id)].flatMap(
      (id) => byList.get(id) ?? [],
    )
  })
  const toListed = ({ charText, pinyinText }: Word): ListedWord => ({
    text: charText,
    hints: pinyinText ? [pinyinText] : [],
  })
  const sorted = $derived(
    sortWords(shownWords.map(toListed), lookedUp.readingsOf, readings),
  )
  const rows = $derived(
    shownWords.map((word, index): ListRow => {
      const entry = entryOf(toListed(word), lookedUp.readingsOf, readings)
      const isFirst = shownWords[index - 1]?.listId !== word.listId
      const heading = section
        ? undefined
        : sections.find(({ id }) => id === word.listId)?.name
      return {
        word,
        isOpen: !entry && lookedUp.readingsOf(word.charText).length > 0,
        ...(entry && { entry }),
        ...(isFirst && heading && { heading }),
      }
    }),
  )
  /** Each only once, so that it is asked for only once. */
  const missing = $derived.by(() => {
    const unknown = new Set(sorted.unknown)
    return [
      ...new Map(
        shownWords
          .filter(({ charText }) => unknown.has(charText))
          .map((word) => [word.charText, word]),
      ).values(),
    ]
  })

  async function load() {
    const isCurrent = latest.start()
    isLoading = true
    const [loaded] = await Promise.all([
      WordListsApi.getWords(listId),
      loadWordLists(),
    ])
    if (!isCurrent()) return
    isGone = loaded === 'gone'
    if (loaded && loaded !== 'gone') {
      await lookedUp.load(loaded.map(({ charText }) => charText))
      if (!isCurrent()) return
      words = loaded
    }
    hasFailed = !loaded || lookedUp.hasFailed
    isLoading = false
  }

  async function loadDue(id: number) {
    const isCurrent = latestDue.start()
    const page = await FlashcardsApi.getFlashcards({ listIds: [id], limit: 1 })
    if (isCurrent()) due = page?.due ?? 0
  }

  async function choose(text: string, id: number) {
    const entry = lookedUp.readingsOf(text).find((word) => word.id === id)
    if (!entry || readings[text] === id) return
    readings = { ...readings, [text]: id }
    const open = (words ?? []).filter(
      (word) => word.charText === text && !word.pinyinText,
    )
    for (const word of open)
      if (!(await WordListsApi.setReading(listId, word.id, entry))) return
  }

  async function remove(word: Word) {
    if (!(await WordListsApi.removeWords(listId, [word.id]))) return false
    words = words?.filter(({ id }) => id !== word.id) ?? null
    loadWordLists()
    return true
  }

  function showSection(id?: number) {
    chosenIds.clear()
    replace(id ? `/lists/${listId}?section=${id}` : `/lists/${listId}`)
  }

  function showInLibrary(id: number) {
    library.value = {
      ...library.value,
      mode: 'all',
      text: '',
      filter: { listIds: [id] },
    }
    push('/library')
  }

  // also when AI found some of the words
  $effect(() => {
    void listId
    void lookedUpCount.value
    untrack(load)
  })
  $effect(() => {
    due = 0
    if (shownId) loadDue(shownId)
  })
  $effect(() => () => {
    latest.start()
    latestDue.start()
  })
</script>

<div
  class="card preset-filled-surface-50-950 relative flex h-full flex-col overflow-hidden rounded-lg"
>
  {#if isLoading}<LoadingBar />{/if}
  {#if isGone}
    <Notice
      text="This list does not exist any more."
      action="Show all lists"
      onAction={() => push('/lists')}
    />
  {:else if hasFailed && !words}
    <Notice
      text="The list could not be loaded."
      action="Try again"
      onAction={load}
    />
  {:else if list && shown && words}
    <header class="mx-auto flex w-full max-w-3xl items-center px-3 pt-2">
      <h1 class="min-w-0 flex-1 truncate text-lg font-medium">{list.name}</h1>
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label="Show in the library"
        title="Show in the library"
        onclick={() => showInLibrary(shown.id)}
      >
        <LibraryBig class="size-5" />
      </button>
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label={`Add words to ${shownName}`}
        title="Add words"
        onclick={() => push(`/import?list=${shown.id}`)}
      >
        <Plus class="size-5" />
      </button>
      <button
        type="button"
        class="btn-icon -mr-2 size-11 shrink-0"
        aria-label={`Change ${shownName}`}
        title="Change"
        onclick={() => (isEditing = true)}
      >
        <Pencil class="size-4 opacity-60" />
      </button>
    </header>

    {#if sections.length}
      <div class="mx-auto w-full max-w-3xl shrink-0 px-2">
        <FilterChip
          isOn={!!section}
          label={`Section: ${section?.name ?? ALL_SECTIONS}`}
          onclick={() => (isChoosingSection = true)}
        >
          <span class="truncate">{section?.name ?? ALL_SECTIONS}</span>
          <ChevronDown class="size-4 shrink-0" />
        </FilterChip>
      </div>
    {/if}

    {#if due}
      <div class="animate-rise-in flex shrink-0 justify-center">
        <button
          type="button"
          class="btn preset-tonal-primary h-11 rounded-full px-4 text-sm"
          onclick={() =>
            push(
              planPath({ only: { listIds: [shown.id] }, names: [shownName] }),
            )}
        >
          <SquareLibrary class="size-4" />
          Review these: {due} due
        </button>
      </div>
    {/if}

    {#if !shownWords.length}
      <Notice
        text={section
          ? 'This section has no words yet.'
          : 'This list has no words yet.'}
        action="Add words"
        onAction={() => push(`/import?list=${shown.id}`)}
      />
    {:else}
      {#snippet everything()}
        {#key shown.id}
          <ListRows
            {rows}
            onAdded={(key) => lookedUp.markAdded(key)}
            onClear={({ isOpen }) => (tab = isOpen ? 'readings' : 'unknown')}
            onRemove={(word) => (removing = word)}
          />
        {/key}
      {/snippet}
      {#snippet aboveUnknown()}
        <ListLookup {listId} words={missing} />
      {/snippet}
      <ListedWords
        {sorted}
        bind:tab
        {readings}
        {chosenIds}
        nextWords={NEXT_WORDS}
        onChoose={choose}
        onAdd={(words, tagNames) => lookedUp.add(words, tagNames)}
        onKnown={(words) => lookedUp.markKnown(words)}
        all={{ count: shownWords.length, content: everything }}
        {aboveUnknown}
      />
    {/if}
  {/if}
</div>

{#if isEditing && shown}
  <ListDialog
    list={shown}
    onDeleted={() => (section ? showSection() : push('/lists'))}
    onClose={() => (isEditing = false)}
  />
{/if}

{#if removing}
  {const word = $derived(removing)}
  <ConfirmDialog
    title={`Remove ${word.charText} from the list?`}
    description="It stays in your library if it is there."
    confirmLabel="Remove"
    onConfirm={() => remove(word)}
    onClose={() => (removing = null)}
  />
{/if}

{#if isChoosingSection}
  <ChoiceSheet
    title="Sections"
    options={[
      { value: null, label: ALL_SECTIONS },
      ...sections.map(({ id, name }) => ({ value: id, label: name })),
    ]}
    value={section?.id ?? null}
    onChoose={(id) => showSection(id ?? undefined)}
    onClose={() => (isChoosingSection = false)}
  />
{/if}
