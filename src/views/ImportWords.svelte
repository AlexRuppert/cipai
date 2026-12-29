<script lang="ts" module>
  import type { ListTab } from '@/components/ListedWords.svelte'
  import { onOtherUser } from '@/lib/auth/user-change'
  import { LookedUp } from '@/lib/transfer/looked-up.svelte'

  /** Kept while the user looks up a word that was not found. */
  let last: {
    text: string
    lookedUp: LookedUp
    readings: Record<string, number>
    chosenIds: SvelteSet<number>
    tab: ListTab
  } | null = null
  onOtherUser(() => (last = null))
</script>

<script lang="ts">
  import ImportInput from '@/components/ImportInput.svelte'
  import KeepListDialog from '@/components/KeepListDialog.svelte'
  import ListedWords from '@/components/ListedWords.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { WordListsApi } from '@/lib/api/word-lists'
  import { parseQueryString } from '@/lib/query-params'
  import { MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
  import { count } from '@/lib/count'
  import {
    parseWordList,
    sortWords,
    toListWords,
  } from '@/lib/transfer/word-list'
  import { fullName } from '@/lib/word-lists/word-lists'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import ListPlus from '@lucide/svelte/icons/list-plus'
  import Pencil from '@lucide/svelte/icons/pencil'
  import { push, replace, router } from 'svelte-spa-router'
  import { SvelteSet } from 'svelte/reactivity'

  /** The list or section that gets the words, instead of the library. */
  const targetId = Number(parseQueryString(router.querystring).get('list'))
  const kept = targetId ? null : last

  let text = $state<string>(kept?.text ?? '')
  const keptWords = kept?.lookedUp ?? new LookedUp()
  let lookedUp = $state.raw(keptWords)
  /** The chosen reading of words with several, by their text in the list. */
  let readings = $state.raw<Record<string, number>>(kept?.readings ?? {})
  let chosenIds = kept?.chosenIds ?? new SvelteSet<number>()
  let isEditing = $state<boolean>(!kept)
  let isKeeping = $state<boolean>(false)
  let isSaving = $state<boolean>(false)
  let tab = $state<ListTab>(kept?.tab ?? 'new')
  let hasListFailed = $state<boolean>(false)

  const target = $derived(wordLists.value?.find(({ id }) => id === targetId))
  const parent = $derived(
    wordLists.value?.find(({ id }) => id === target?.parentId),
  )
  const list = $derived(parseWordList(text))
  const sorted = $derived(sortWords(list.words, lookedUp.readingsOf, readings))

  function keep() {
    if (!targetId) last = { text, lookedUp, readings, chosenIds, tab }
  }

  function showTab(next: ListTab) {
    tab = next
    keep()
  }

  async function loadTarget() {
    hasListFailed = false
    hasListFailed = !(await loadWordLists())
  }

  async function load(isFirst: boolean) {
    if (!list.words.length) return
    if (!(await lookedUp.load(list.words.map((word) => word.text)))) return
    if (targetId) return saveInTarget()
    if (isFirst) {
      // the user picked these words already, by making the list
      for (const { id } of sorted.newWords) chosenIds.add(id)
      if (!sorted.newWords.length && sorted.choices.length) tab = 'readings'
    }
    keep()
  }

  const wordsToKeep = () =>
    toListWords(list.words, lookedUp.readingsOf, readings)

  async function saveInTarget() {
    if (isSaving) return
    isSaving = true
    const { id, name } = target ?? { id: targetId, name: undefined }
    // headings in the text win, and a section has none of its own
    const words = parent
      ? wordsToKeep().map((word) => ({ section: name, ...word }))
      : wordsToKeep()
    const listId = parent?.id ?? id
    const isSaved = await WordListsApi.addWords(listId, words)
    isSaving = false
    if (!isSaved) return (isEditing = true)
    replace(parent ? `/lists/${listId}?section=${id}` : `/lists/${listId}`)
  }

  function open(input: string) {
    text = input
    lookedUp = new LookedUp()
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

  function announce(id: number, name: string) {
    toaster.success({
      title: `Kept as “${name}”`,
      action: { label: 'Open', onClick: () => push(`/lists/${id}`) },
    })
  }

  // what was not found may have been added since
  if (kept) load(!keptWords.isReady)
  if (targetId && !wordLists.value) loadTarget()
</script>

<div
  class="card preset-filled-surface-50-950 relative flex h-full flex-col overflow-hidden rounded-lg"
>
  {#if lookedUp.isLoading || isSaving}
    <LoadingBar />
  {/if}

  {#if isEditing}
    <!-- a section must be known before anything is saved in it -->
    {#if !targetId || target}
      <ImportInput
        initialText={text}
        listName={target && fullName(target.name, parent?.name)}
        onOpen={open}
        onCancel={targetId
          ? () => history.back()
          : text
            ? () => (isEditing = false)
            : undefined}
      />
    {:else if wordLists.value}
      <Notice
        text="This list does not exist any more."
        action="Show all lists"
        onAction={() => push('/lists')}
      />
    {:else if hasListFailed}
      <Notice
        text="The list could not be loaded."
        action="Try again"
        onAction={loadTarget}
      />
    {:else}
      <LoadingBar />
    {/if}
  {:else}
    {#snippet actions()}
      {#if lookedUp.isReady && !targetId}
        <button
          type="button"
          class="btn h-11 shrink-0 px-2 text-sm text-primary-400"
          onclick={() => (isKeeping = true)}
        >
          <ListPlus class="size-4" />
          Keep as list
        </button>
      {/if}
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label="Another list"
        title="Another list"
        onclick={() => (isEditing = true)}
      >
        <Pencil class="size-5" />
      </button>
    {/snippet}
    {#snippet hint()}
      {#if list.isCut || (lookedUp.isReady && list.skipped)}
        <p class="px-3 pb-1 text-sm text-amber-300">
          {#if list.isCut}
            Only the first {MAX_WORDS_AT_ONCE.toLocaleString('en')} words are used.
          {/if}
          {#if list.skipped}
            {count(list.skipped, 'line')} without Chinese characters skipped.
          {/if}
        </p>
      {/if}
      {#if !list.words.length}
        <Notice text="There are no Chinese characters in this list." />
      {:else if lookedUp.hasFailed && !lookedUp.isReady}
        <Notice
          text="The words could not be looked up."
          action="Try again"
          onAction={() => load(true)}
        />
      {/if}
    {/snippet}
    <ListedWords
      sorted={lookedUp.isReady && list.words.length && !targetId
        ? sorted
        : null}
      bind:tab={() => tab, showTab}
      {readings}
      {chosenIds}
      onChoose={choose}
      onAdd={(words, tagNames) => lookedUp.add(words, tagNames)}
      onKnown={(words) => lookedUp.markKnown(words)}
      {actions}
      {hint}
    />
  {/if}
</div>

{#if isKeeping}
  <KeepListDialog
    words={wordsToKeep()}
    onSaved={announce}
    onClose={() => (isKeeping = false)}
  />
{/if}
