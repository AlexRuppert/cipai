<script lang="ts">
  import BottomSheet from '@/components/BottomSheet.svelte'
  import ChoiceSheet from '@/components/ChoiceSheet.svelte'
  import ConfirmDialog from '@/components/ConfirmDialog.svelte'
  import FilterChip from '@/components/FilterChip.svelte'
  import ListDialog from '@/components/ListDialog.svelte'
  import ListedWords, { type ListTab } from '@/components/ListedWords.svelte'
  import ListLookup from '@/components/ListLookup.svelte'
  import ListPicker from '@/components/ListPicker.svelte'
  import ListRows, { type ListRow } from '@/components/ListRows.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import SelectionBar from '@/components/SelectionBar.svelte'
  import SelectionHeader from '@/components/SelectionHeader.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { WordListsApi } from '@/lib/api/word-lists'
  import { planPath } from '@/lib/flashcard/session-plan'
  import { parseQueryString } from '@/lib/query-params'
  import { createLatest } from '@/lib/search/search-state'
  import { toggleSelected, type Selected } from '@/lib/selection'
  import { count } from '@/lib/statistics/texts'
  import { LookedUp } from '@/lib/transfer/looked-up.svelte'
  import { entryOf, sortWords, type ListedWord } from '@/lib/transfer/word-list'
  import { fullName, namesOf } from '@/lib/word-lists/word-lists'
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import { showOnly } from '@/stores/library'
  import { lookedUpCount } from '@/stores/list-lookup'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import FolderInput from '@lucide/svelte/icons/folder-input'
  import LibraryBig from '@lucide/svelte/icons/library-big'
  import ListChecks from '@lucide/svelte/icons/list-checks'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Plus from '@lucide/svelte/icons/plus'
  import SquareLibrary from '@lucide/svelte/icons/square-library'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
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
  let removing = $state.raw<Word[] | null>(null)
  /** Null unless words are being selected. */
  let selected = $state.raw<Selected | null>(null)
  let isMoving = $state<boolean>(false)
  let isSavingMove = $state<boolean>(false)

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

  const selectedWords = $derived(
    shownWords.filter(({ id }) => selected?.has(id)),
  )

  async function remove(gone: Word[]) {
    const ids = new Set(gone.map(({ id }) => id))
    if (!(await WordListsApi.removeWords(listId, [...ids]))) return false
    words = words?.filter(({ id }) => !ids.has(id)) ?? null
    selected = null
    loadWordLists()
    return true
  }

  async function move(to: number) {
    if (isSavingMove) return
    isSavingMove = true
    const ids = selectedWords.map(({ id }) => id)
    const isMoved = await WordListsApi.moveWords(listId, ids, to)
    isSavingMove = false
    if (!isMoved) return
    isMoving = false
    selected = null
    toaster.success({
      title: `Moved ${count(ids.length, 'word')}`,
      description: `To ${namesOf(wordLists.value ?? []).get(to) ?? 'the list'}.`,
    })
    load()
  }

  function showSection(id?: number) {
    selected = null
    chosenIds.clear()
    replace(id ? `/lists/${listId}?section=${id}` : `/lists/${listId}`)
  }

  function showInLibrary(id: number) {
    showOnly({ listIds: [id] })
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

    {#if due && !selected}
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
            onRemove={(word) => (removing = [word])}
            {selected}
            onToggle={(id) =>
              (selected = selected && toggleSelected(selected, id))}
          />
        {/key}
      {/snippet}
      {#snippet aboveUnknown()}
        <ListLookup {listId} words={missing} />
      {/snippet}
      {#if selected}
        <div
          class="mx-auto flex w-full max-w-3xl shrink-0 flex-wrap gap-1.5 px-2 pt-1 pb-1"
        >
          <SelectionHeader
            {selected}
            shown={shownWords.map(({ id }) => id)}
            onSelect={(next) => (selected = next)}
            onStop={() => (selected = null)}
          />
        </div>
        <div class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
          {@render everything()}
        </div>
        <SelectionBar
          isEmpty={!selectedWords.length}
          actions={[
            {
              label: 'Move to…',
              icon: FolderInput,
              onclick: () => (isMoving = true),
            },
            {
              label: 'Remove from list',
              icon: Trash2,
              onclick: () => (removing = selectedWords),
            },
          ]}
        />
      {:else}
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
        >
          {#snippet actions()}
            <button
              type="button"
              class="btn-icon size-11 shrink-0"
              aria-label="Select several words"
              title="Select"
              onclick={() => (selected = new Set())}
            >
              <ListChecks class="size-5 opacity-60" />
            </button>
          {/snippet}
        </ListedWords>
      {/if}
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
  {const gone = $derived(removing)}
  {const name = $derived(
    gone.length === 1 ? gone[0]!.charText : count(gone.length, 'word'),
  )}
  <ConfirmDialog
    title={`Remove ${name} from the list?`}
    description="What is in your library stays there."
    confirmLabel="Remove"
    onConfirm={() => remove(gone)}
    onClose={() => (removing = null)}
  />
{/if}

{#if isMoving}
  <BottomSheet
    title={`Move ${count(selectedWords.length, 'word')} to`}
    onClose={() => (isMoving = false)}
  >
    <ListPicker chosenIds={[]} isDisabled={isSavingMove} onToggle={move} />
    {#snippet footer()}
      <Dialog.CloseTrigger class="btn preset-tonal h-11 flex-1">
        Cancel
      </Dialog.CloseTrigger>
    {/snippet}
  </BottomSheet>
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
