<!-- The open text, where the user left it, and the details of the word that was tapped. -->
<script lang="ts">
  import ReaderSummary from '@/components/ReaderSummary.svelte'
  import ReaderText from '@/components/ReaderText.svelte'
  import ReaderWord from '@/components/ReaderWord.svelte'
  import { ReaderApi } from '@/lib/api/reader'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { readingsOf, sentenceAt } from '@/lib/reader/reading'
  import { piecesAt } from '@/lib/reader/sentence-parts'
  import { readAloud } from '@/lib/speech/tts'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { savedText, updateSavedText } from '@/stores/reader'
  import Check from '@lucide/svelte/icons/check'
  import Circle from '@lucide/svelte/icons/circle'
  import { tick, untrack } from 'svelte'

  interface Props {
    loaded: LoadedText
  }
  let { loaded }: Props = $props()

  /** Index of the token whose details are open. */
  let selected = $state<number | null>(null)
  let scroller = $state<HTMLElement>()
  let drawnText = $state<ReaderText>()

  async function restorePosition() {
    const { position } = savedText.value
    if (!scroller) return
    scroller.scrollTop = position
    // only the beginning of a long text is drawn at first
    while (scroller && scroller.scrollTop < position - 1) {
      if (!drawnText?.drawMore()) break
      await tick()
      if (scroller) scroller.scrollTop = position
    }
  }

  let positionTimer: ReturnType<typeof setTimeout> | undefined
  function keepPosition() {
    clearTimeout(positionTimer)
    const position = scroller?.scrollTop ?? 0
    const { text } = savedText.value
    positionTimer = setTimeout(() => {
      // another text may have been opened meanwhile
      if (savedText.value.text === text) updateSavedText({ position })
    }, 300)
  }

  async function select(index: number) {
    selected = selected === index ? null : index
    if (selected !== null && savedText.value.sound) {
      const { text, pinyinText } = loaded.tokens[index]!
      readAloud(text, loaded.words[index]?.pinyinText ?? pinyinText)
    }
    await tick()
    // the details may cover it
    scroller
      ?.querySelector(`[data-token="${selected}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }

  /** The focus goes back to the word, which opened the details. */
  function closeWord() {
    const word = scroller?.querySelector<HTMLElement>(
      `[data-token="${selected}"]`,
    )
    selected = null
    word?.focus({ preventScroll: true })
  }

  function chooseReading({ charText, id }: ReaderDto.Word) {
    updateSavedText({
      readings: { ...savedText.value.readings, [charText]: id },
    })
  }

  async function finish() {
    const { id, isFinished } = savedText.value
    if (id === null) return
    updateSavedText({ isFinished: !isFinished })
    const isSaved = await ReaderApi.setFinished(id, !isFinished)
    if (!isSaved && savedText.value.id === id) updateSavedText({ isFinished })
  }

  $effect(() => {
    untrack(() => void restorePosition())
  })
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && !event.defaultPrevented && selected !== null)
      closeWord()
  }}
/>

<div
  bind:this={scroller}
  class="min-h-0 flex-1 overflow-y-auto px-3 pt-2 pb-6"
  onscroll={keepPosition}
>
  <ReaderSummary counts={loaded.counts} />
  <ReaderText
    bind:this={drawnText}
    tokens={loaded.tokens}
    words={loaded.words}
    display={savedText.value}
    {selected}
    onSelect={select}
    {scroller}
  />
  {#if savedText.value.id !== null}
    {const { isFinished } = $derived(savedText.value)}
    <div class="flex justify-center pt-6">
      <button
        type="button"
        class={[
          'btn h-11 rounded-full px-6 transition-colors duration-150 motion-reduce:transition-none',
          isFinished ? 'preset-filled-primary-500' : 'preset-tonal',
        ]}
        aria-pressed={isFinished}
        onclick={finish}
      >
        {#if isFinished}
          <Check class="size-4" />
        {:else}
          <Circle class="size-4" />
        {/if}
        Finished
      </button>
    </div>
  {/if}
</div>
{#if selected !== null && loaded.tokens[selected]}
  {const token = $derived(loaded.tokens[selected]!)}
  <ReaderWord
    text={token.text}
    pinyinText={token.pinyinText}
    word={loaded.words[selected]}
    readings={readingsOf(token, loaded.wordsById)}
    sentence={sentenceAt(loaded.tokens, selected)}
    pieces={piecesAt(loaded.tokens, loaded.words, selected)}
    textId={savedText.value.id}
    words={loaded.result?.words ?? []}
    addedKeys={loaded.addedKeys}
    onAdded={loaded.markAdded}
    onReading={chooseReading}
    onKnown={(word, isKnown) => loaded.setKnown([word], isKnown)}
    onClose={closeWord}
  />
{/if}
