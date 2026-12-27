<!-- "New words for you", or words to start with. Folds away and says nothing if it fails. -->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { ReaderApi } from '@/lib/api/reader'
  import { SuggestionsApi } from '@/lib/api/suggestions'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { goRoute } from '@/routes'
  import type { SuggestionsDto } from '@/server/api/suggestions/suggestions.schema'
  import { closeSuggestions, isSuggestionsClosed } from '@/stores/suggestions'
  import { describeReason } from '@/lib/suggestions/suggest'
  import Check from '@lucide/svelte/icons/check'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import Clock from '@lucide/svelte/icons/clock'
  import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical'
  import { Menu } from '@skeletonlabs/skeleton-svelte'
  import AddableWord from './AddableWord.svelte'
  import ActionButton from './ActionButton.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import NewWordsPicker from './NewWordsPicker.svelte'
  import Notice from './Notice.svelte'

  type Word = SuggestionsDto.Word

  interface Props {
    /** Offered after adding a word, where that leads on. */
    onLearn?: () => void
    /** How many words are shown at first. */
    count?: number
  }
  let { onLearn, count = 3 }: Props = $props()

  const MORE = 5

  let words = $state.raw<Word[]>([])
  let isStart = $state<boolean>(false)
  let more = $state<number>(0)
  /** Some of the words to start with are in the library now. */
  let hasAddedChosen = $state<boolean>(false)
  let isSaving = false
  let last = $state.raw<{
    text: string
    /** Takes it back; missing for an added word, which the library can remove. */
    undo?: () => Promise<boolean>
    word: Word
  } | null>(null)
  /** Another word moves under the finger. */
  const isSecondTap = createDoubleTapGuard()

  const shown = $derived(words.slice(0, count + more))

  async function load() {
    const list = await SuggestionsApi.list()
    if (!list) return
    words = list.words
    isStart = list.isStart
  }

  function toggle() {
    closeSuggestions(!isSuggestionsClosed.value)
    if (!isSuggestionsClosed.value && !words.length) load()
  }

  async function drop(done: Word[]) {
    const ids = new Set(done.map(({ id }) => id))
    words = words.filter(({ id }) => !ids.has(id))
    if (words.length < count && !isStart) await load()
  }

  async function act(
    word: Word,
    send: () => Promise<boolean>,
    text: string,
    undo?: () => Promise<boolean>,
  ) {
    if (isSaving || isSecondTap()) return
    isSaving = true
    if (await send()) {
      last = { word, text, undo }
      await drop([word])
    }
    isSaving = false
  }

  const add = (word: Word) =>
    act(word, () => addAll([word]), 'added to your library')
  const know = (word: Word) =>
    act(
      word,
      () => setKnown([word], true),
      'added as known',
      () => setKnown([word], false),
    )
  const setKnown = async (chosen: Word[], isKnown: boolean) =>
    (await ReaderApi.setKnown(
      chosen.map(({ id }) => id),
      isKnown,
    )) !== null
  const skip = (word: Word) =>
    act(
      word,
      () => SuggestionsApi.setSkipped(word.id, true),
      'hidden for a month',
      () => SuggestionsApi.setSkipped(word.id, false),
    )

  async function undo() {
    if (!last?.undo || isSaving) return
    isSaving = true
    if (await last.undo()) {
      words = [last.word, ...words]
      last = null
    }
    isSaving = false
  }

  const addAll = async (chosen: Word[], tagNames: string[] = []) =>
    (await FlashcardsApi.createMany(
      chosen.map(({ id }) => id),
      tagNames,
    )) !== null

  /** From the list to start with, where several are chosen. */
  async function saveChosen(chosen: Word[], send: () => Promise<boolean>) {
    if (!(await send())) return false
    await drop(chosen)
    return true
  }

  async function addChosen(chosen: Word[], tagNames: string[]) {
    const isAdded = await saveChosen(chosen, () => addAll(chosen, tagNames))
    if (isAdded) hasAddedChosen = true
    return isAdded
  }

  if (!isSuggestionsClosed.value) load()
</script>

{#if hasAddedChosen && !words.length}
  <Notice
    text="Your first words are in the library."
    action="Start learning"
    onAction={() => goRoute('/review')}
  />
{:else if words.length || last || isSuggestionsClosed.value}
  <section
    class="animate-rise-in mx-auto w-full max-w-2xl"
    aria-label="New words"
  >
    <button
      type="button"
      class="flex h-11 w-full items-center justify-between px-3 text-left text-sm opacity-60"
      aria-expanded={!isSuggestionsClosed.value}
      onclick={toggle}
    >
      {isStart ? 'Everyday words to start with' : 'New words for you'}
      <ChevronDown
        class={[
          'size-4 transition-transform duration-150 motion-reduce:transition-none',
          !isSuggestionsClosed.value && 'rotate-180',
        ]}
      />
    </button>
    {#if !isSuggestionsClosed.value}
      {#if isStart}
        <NewWordsPicker
          newWords={words.map((word) => ({ word, count: 1 }))}
          onAdd={addChosen}
          onKnown={(chosen) => saveChosen(chosen, () => setKnown(chosen, true))}
        />
      {:else}
        <ul class="divide-y divide-surface-500/20 pl-3">
          {#each shown as word (word.id)}
            <AddableWord
              {word}
              reason={describeReason(word)}
              onAdd={() => add(word)}
              onAdded={() => {
                last = { word, text: 'added to your library' }
                drop([word])
              }}
            >
              {#snippet menu()}
                <LazyPopup
                  kind="menu"
                  placement="top-end"
                  onSelect={(value) =>
                    value === 'know' ? know(word) : skip(word)}
                  class="btn-icon size-11 shrink-0 opacity-60"
                  aria-label={`More actions for ${word.charText}`}
                  title="More actions"
                >
                  {#snippet trigger()}<EllipsisVertical
                      class="size-4"
                    />{/snippet}
                  <Menu.Content class="animate-rise-in">
                    <Menu.Item value="know" class="h-11">
                      <Check class="size-4" />
                      <Menu.ItemText>I know it</Menu.ItemText>
                    </Menu.Item>
                    <Menu.Item value="skip" class="h-11">
                      <Clock class="size-4" />
                      <Menu.ItemText>Not now</Menu.ItemText>
                    </Menu.Item>
                  </Menu.Content>
                </LazyPopup>
              {/snippet}
            </AddableWord>
          {/each}
        </ul>
        <div
          class="flex min-h-11 items-center justify-between gap-1.5 px-3 py-1.5"
        >
          <p class="min-w-0 flex-1 truncate text-sm opacity-70" role="status">
            {#if last}{last.word.charText} {last.text}{/if}
          </p>
          {#if last?.undo}
            <ActionButton onclick={undo}>Undo</ActionButton>
          {:else if last && onLearn}
            <ActionButton onclick={onLearn}>Learn it now</ActionButton>
          {/if}
          {#if words.length > shown.length}
            <ActionButton onclick={() => (more += MORE)}>
              Show more
            </ActionButton>
          {/if}
        </div>
      {/if}
    {/if}
  </section>
{/if}
