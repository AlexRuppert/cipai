<!-- The user describes a situation, and AI suggests words for it. -->
<script lang="ts">
  import KeepListDialog from '@/components/KeepListDialog.svelte'
  import ListedWords, { type ListTab } from '@/components/ListedWords.svelte'
  import MissionList from '@/components/MissionList.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import WritingState from '@/components/WritingState.svelte'
  import { sortWords, toListWords } from '@/lib/transfer/word-list'
  import {
    isUnsaved,
    MAX_SITUATION_LENGTH,
    MAX_SUGGESTED_WORDS,
    toListed,
    withEntriesByAi,
  } from '@/lib/word-lists/suggested-words'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { askForGoals, missionGoals } from '@/stores/missions'
  import {
    askForMore,
    askForWords,
    asking,
    chooseReadings,
    dismissAsking,
    lookUpSuggested,
    saveEntries,
    situationDraft,
    suggestion,
  } from '@/stores/suggested-words'
  import Bot from '@lucide/svelte/icons/bot'
  import ListPlus from '@lucide/svelte/icons/list-plus'
  import MessagesSquare from '@lucide/svelte/icons/messages-square'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import { push } from 'svelte-spa-router'

  type Word = ReaderDto.Word

  let isEditing = $state<boolean>(!suggestion.value)
  let isKeeping = $state<boolean>(false)
  let tab = $state<ListTab>('new')
  let isHere = true

  const shown = $derived(suggestion.value)
  const lookedUp = $derived(shown?.lookedUp)
  /** Without those that are still being looked up. */
  const words = $derived(
    shown?.words.filter(({ charText }) => lookedUp?.has(charText)) ?? [],
  )
  const readingsOf = $derived(
    withEntriesByAi(shown?.words ?? [], (text) =>
      lookedUp ? lookedUp.readingsOf(text) : [],
    ),
  )
  const listed = $derived(words.map(toListed))
  const sorted = $derived(sortWords(listed, readingsOf, shown?.readings ?? {}))

  async function ask() {
    const situation = situationDraft.value.trim()
    if (!situation || asking.value.isBusy) return
    const hasWords = await askForWords(situation)
    if (isHere) {
      if (!hasWords) return
      tab = 'new'
      isEditing = false
    } else if (hasWords)
      toaster.success({
        title: 'Your words are ready',
        action: { label: 'Open', onClick: () => push('/lists/suggest') },
      })
    else if (asking.value.error)
      toaster.error({ title: 'No words', description: asking.value.error })
  }

  function choose(text: string, id: number) {
    if (!shown) return
    const { readings, chosenIds } = shown
    const { [text]: previous, ...others } = readings
    if (previous !== undefined) chosenIds.delete(previous)
    if (previous === id) return chooseReadings(others)
    chosenIds.add(id)
    chooseReadings({ ...others, [text]: id })
  }

  async function add(words: Word[], tagNames: string[]) {
    const saved = await saveEntries(words)
    return !!saved && !!lookedUp && lookedUp.add(saved, tagNames)
  }

  async function markKnown(words: Word[]) {
    const saved = await saveEntries(words)
    return !!saved && !!lookedUp && lookedUp.markKnown(saved)
  }

  const saveMissing = async () =>
    !!(await saveEntries(sorted.newWords.filter(isUnsaved)))

  function announce(id: number, name: string) {
    toaster.success({
      title: `Kept as “${name}”`,
      action: { label: 'Open', onClick: () => push(`/lists/${id}`) },
    })
  }

  /** The goals for the same situation are still there after going back. */
  function openMission() {
    if (!shown) return
    if (missionGoals.value?.situation !== shown.situation)
      askForGoals(shown.situation)
    push('/lists/mission')
  }

  // a word may have been added or removed elsewhere since
  lookUpSuggested()
  $effect(() => () => (isHere = false))
</script>

<div
  class="card preset-filled-surface-50-950 relative flex h-full flex-col overflow-hidden rounded-lg"
>
  {#if asking.value.isBusy || lookedUp?.isLoading}<LoadingBar />{/if}

  {#if isEditing || !shown}
    <form
      class="animate-rise-in mx-auto flex h-full w-full max-w-2xl flex-col gap-3 overflow-y-auto p-3"
      onsubmit={(event) => {
        event.preventDefault()
        ask()
      }}
    >
      <h1 class="flex items-center gap-2 text-lg font-medium">
        <Bot class="size-5 text-violet-300" />
        Words for a situation
      </h1>
      <textarea
        bind:value={situationDraft.value}
        class="textarea min-h-28 resize-none text-base"
        aria-label="Situation"
        placeholder="I am going to a Chinese restaurant to try hotpot and need some words"
        maxlength={MAX_SITUATION_LENGTH}
        autocomplete="off"></textarea>
      <p class="text-xs text-surface-700-300">
        Sent to AI: this text, your rough level and some words that you know.
        Nothing is added to your library yet.
      </p>
      <WritingState
        status={asking.value}
        name="your words"
        onSaveAgain={() => {}}
        onDismiss={dismissAsking}
      />
      <div class="flex gap-2">
        <button
          type="button"
          class="btn preset-tonal h-11"
          onclick={() => (shown ? (isEditing = false) : push('/lists'))}
        >
          {asking.value.isBusy ? 'Back' : 'Cancel'}
        </button>
        <button
          type="submit"
          class="btn preset-filled-primary-500 h-11 flex-1"
          disabled={!situationDraft.value.trim() || asking.value.isBusy}
        >
          Suggest words
        </button>
      </div>
      <MissionList />
    </form>
  {:else}
    {#snippet actions()}
      {#if words.length}
        <button
          type="button"
          class="btn h-11 shrink-0 px-2 text-sm text-primary-400"
          title="Use the words in a short role-play"
          onclick={openMission}
        >
          <MessagesSquare class="size-4" />
          Mission
        </button>
        <button
          type="button"
          class="btn-icon size-11 shrink-0"
          aria-label="Keep as list"
          title="Keep as list"
          onclick={() => (isKeeping = true)}
        >
          <ListPlus class="size-5" />
        </button>
      {/if}
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label="Another situation"
        title="Another situation"
        onclick={() => (isEditing = true)}
      >
        <Pencil class="size-5" />
      </button>
    {/snippet}
    {#snippet hint()}
      {#if lookedUp?.hasFailed}
        <Notice
          text="The words could not be looked up."
          action="Try again"
          onAction={lookUpSuggested}
        />
      {/if}
    {/snippet}
    {#snippet more()}
      <div class="flex flex-col items-center px-3 py-2">
        {#if asking.value.isBusy || asking.value.error || asking.value.needsKey}
          <WritingState
            status={asking.value}
            name="more words"
            onSaveAgain={() => {}}
            onDismiss={dismissAsking}
          />
        {:else if shown.isComplete}
          <p class="text-sm opacity-60" role="status">
            AI found no further words.
          </p>
        {:else if shown.words.length < MAX_SUGGESTED_WORDS}
          <button
            type="button"
            class="btn preset-tonal h-11 text-sm text-violet-200"
            onclick={askForMore}
          >
            <Sparkles class="size-4" />
            More words
          </button>
        {/if}
      </div>
    {/snippet}
    <ListedWords
      sorted={lookedUp?.isReady ? sorted : null}
      bind:tab
      readings={shown.readings}
      chosenIds={shown.chosenIds}
      order="Most useful first"
      onChoose={choose}
      onAdd={add}
      onKnown={markKnown}
      afterNew={more}
      {actions}
      {hint}
    />
  {/if}
</div>

{#if isKeeping && shown}
  <KeepListDialog
    initialName={shown.title}
    words={toListWords(listed, readingsOf, shown.readings)}
    beforeSave={saveMissing}
    onSaved={announce}
    onClose={() => (isKeeping = false)}
  />
{/if}
