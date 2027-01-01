<!-- The open text, where the user left it, and the details of the word that was tapped. -->
<script lang="ts">
  import ReaderSummary from '@/components/ReaderSummary.svelte'
  import ReaderText from '@/components/ReaderText.svelte'
  import ReaderWord from '@/components/ReaderWord.svelte'
  import { ReaderApi } from '@/lib/api/reader'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { MIN_QUESTIONS, planTextRound } from '@/lib/reader/after-reading'
  import { nextWord, readingsOf, wordsWithin } from '@/lib/reader/reading'
  import { openPopup, shortcutKey } from '@/lib/shortcuts'
  import { TextPlayer } from '@/lib/speech/text-player.svelte'
  import PlayerBar from '@/components/PlayerBar.svelte'
  import { piecesAt } from '@/lib/reader/sentence-parts'
  import { prepareReading, readAloud } from '@/lib/speech/tts'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { savedText, startOfReading, updateSavedText } from '@/stores/reader'
  import Check from '@lucide/svelte/icons/check'
  import Circle from '@lucide/svelte/icons/circle'
  import Dumbbell from '@lucide/svelte/icons/dumbbell'
  import { tick, untrack } from 'svelte'

  interface Props {
    loaded: LoadedText
    isSaving: boolean
    onSave: () => void
    /** Opens the round about the text. */
    onPractice: () => void
  }
  let { loaded, isSaving, onSave, onPractice }: Props = $props()

  /** Index of the token whose details are open. */
  let selected = $state<number | null>(null)
  let scroller = $state<HTMLElement>()
  let drawnText = $state<ReaderText>()

  const player = new TextPlayer({
    sentences: () => loaded.sentences,
    wordsIn: (range) => piecesAt(loaded.tokens, loaded.words, range),
    options: () => savedText.value,
  })
  export const isPlayerOpen = () => player.position !== null
  /** The details of a word take its place. */
  export const isPlayerShown = () => isPlayerOpen() && selected === null

  /** Starts with the sentence of the tapped word, or else with the first one on the screen. */
  export function togglePlayer() {
    if (isPlayerOpen() && selected === null) return player.close()
    const token = selected ?? firstVisible()
    selected = null
    player.play(loaded.ranges[token]?.[0] ?? 0)
  }

  /** Whether AI has prepared enough of the text. */
  const canPractice = $derived(
    planTextRound(loaded.prepared, { canHear: true }).length >= MIN_QUESTIONS,
  )

  const elementOf = (token: number) =>
    scroller?.querySelector<HTMLElement>(`[data-token="${token}"]`)

  function firstVisible(): number {
    const top = scroller?.getBoundingClientRect().top ?? 0
    const element = [
      ...(scroller?.querySelectorAll<HTMLElement>('[data-token]') ?? []),
    ].find((word) => word.getBoundingClientRect().top >= top)
    return Number(element?.dataset.token ?? 0)
  }

  /** Where the sentences start that were tapped while the text is hidden. */
  let shown = $state.raw<ReadonlySet<number>>(new Set())
  const isTextHidden = $derived(
    savedText.value.listenFirst && player.position !== null,
  )
  const startOf = (token: number) =>
    loaded.sentences[loaded.sentenceOf(token)]?.range[0] ?? 0
  const isHidden = (token: number) => isTextHidden && !shown.has(startOf(token))
  // each time it is heard, the text is hidden again
  $effect(() => {
    if (!isTextHidden) shown = new Set()
  })

  function switchHidden(start: number) {
    if (isTextHidden) shown = shown.symmetricDifference(new Set([start]))
  }

  const spoken = $derived(
    player.range ? loaded.tokensIn(player.range) : undefined,
  )

  /** Selected, or read aloud. */
  const highlighted = $derived(
    selected === null
      ? spoken
      : loaded.tokensIn(loaded.sentences[loaded.sentenceOf(selected)]!.range),
  )

  /** Brings a sentence, or a part of it, on the screen. Returns whether it fits. */
  async function follow(range: [number, number]): Promise<boolean> {
    const words = wordsWithin(loaded.tokens, range)
    if (!words) return false
    const [first, last] = words
    // only the beginning of a long text is drawn at first
    while (scroller && !elementOf(last) && drawnText?.drawMore()) await tick()
    const start = elementOf(first)?.getBoundingClientRect()
    const end = elementOf(last)?.getBoundingClientRect()
    if (!scroller || !start || !end) return false
    const view = scroller.getBoundingClientRect()
    if (start.top >= view.top && end.bottom <= view.bottom) return true
    const room = view.height - (end.bottom - start.top)
    if (room < 0 && selected !== null) return false
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    scroller.scrollBy({
      // with the line before it, if there is room
      top: start.top - view.top - Math.max(4, Math.min(48, room)),
      behavior: isStill ? 'auto' : 'smooth',
    })
    return true
  }

  $effect(() => {
    if (spoken) untrack(() => void follow(spoken))
  })
  $effect(() => () => player.close())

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

  /** Opens the sentence that the user came for. */
  async function showStart() {
    const start = startOfReading.value
    startOfReading.value = null
    if (start === null) return
    const token = loaded.ranges.findIndex(([, end]) => end > start)
    if (token < 0) return
    selected = token
    await tick()
    if (highlighted) await follow(highlighted)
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
    // it goes on reading; the next tap opens the word
    if (isHidden(index)) return switchHidden(startOf(index))
    player.pause()
    // so that the user can go on from another sentence
    if (isPlayerOpen()) player.moveTo(loaded.ranges[index]?.[0] ?? 0)
    selected = selected === index ? null : index
    if (selected !== null && savedText.value.sound) {
      const { text, pinyinText } = loaded.tokens[index]!
      const pinyin = loaded.words[index]?.pinyinText ?? pinyinText
      // a word is not a sentence: the natural voice says some of them badly
      readAloud({ text, pinyin, place: 'words' })
    }
    if (selected !== null) prepareSentence(index)
    await tick()
    // the details may cover it
    if (selected === null || !highlighted || (await follow(highlighted))) return
    elementOf(selected)?.scrollIntoView({ block: 'nearest' })
  }

  /** Its button is right below. */
  function prepareSentence(index: number) {
    const { text, range } = loaded.sentences[loaded.sentenceOf(index)]!
    const words = piecesAt(loaded.tokens, loaded.words, range)
    prepareReading([{ text, words, place: 'reader' }])
  }

  /** From within the details, the focus goes back to the word, which opened them. */
  function closeWord() {
    const word = selected === null ? null : elementOf(selected)
    const focused = document.activeElement
    const isInDetails =
      focused !== document.body && !scroller?.contains(focused)
    selected = null
    if (isInDetails) word?.focus({ preventScroll: true })
  }

  /** To the next word or the one before; from no word, to the first one on the screen. */
  async function moveSelection(by: 1 | -1) {
    const next =
      selected === null ? firstVisible() : nextWord(loaded.tokens, selected, by)
    if (next === undefined) return
    // otherwise Space would press the word that was focused before
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
    await select(next)
  }

  /** Q and W are next to each other and near Space, so that one hand is enough. */
  const STEP_KEYS: Record<string, 1 | -1> = {
    q: -1,
    w: 1,
    arrowleft: -1,
    arrowright: 1,
  }

  /** The keys that have no button here at the moment. */
  function handleKey(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      if (event.defaultPrevented || openPopup()) return
      if (selected !== null) closeWord()
      else if (isPlayerOpen()) player.close()
      return
    }
    const key = shortcutKey(event)?.toLowerCase()
    if (!key) return
    const by = STEP_KEYS[key]
    if (by) {
      event.preventDefault()
      if (isPlayerShown()) player.skip(by)
      else if (selected !== null || by === 1) moveSelection(by)
    } else if (key === 'r' && isPlayerShown()) player.again()
    else if (key === 'e' && isPlayerShown()) switchHidden(player.position!)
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
    untrack(async () => {
      await restorePosition()
      await showStart()
      player.prepare(loaded.ranges[firstVisible()]?.[0] ?? 0)
    })
  })
</script>

<svelte:window onkeydown={handleKey} />

<div
  bind:this={scroller}
  class="min-h-0 flex-1 overflow-y-auto px-3 pt-2 pb-[calc(--spacing(6)+env(safe-area-inset-bottom))]"
  onscroll={keepPosition}
>
  <ReaderSummary {loaded} {isSaving} {onSave} />
  <ReaderText
    bind:this={drawnText}
    tokens={loaded.tokens}
    words={loaded.words}
    display={savedText.value}
    {selected}
    onSelect={select}
    marks={loaded.marks}
    {highlighted}
    isHidden={isTextHidden ? isHidden : undefined}
    {scroller}
  />
  <div class="flex flex-wrap justify-center gap-2 pt-6">
    {#if savedText.value.id !== null}
      {const { isFinished } = $derived(savedText.value)}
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
    {/if}
    {#if canPractice}
      <button
        type="button"
        class="btn preset-tonal h-11 rounded-full px-6"
        onclick={onPractice}
      >
        <Dumbbell class="size-4" />
        Practice the text
      </button>
    {/if}
  </div>
</div>
{#if selected !== null && loaded.tokens[selected]}
  {const token = $derived(loaded.tokens[selected]!)}
  {const sentence = $derived(loaded.sentences[loaded.sentenceOf(selected)]!)}
  <ReaderWord
    text={token.text}
    pinyinText={token.pinyinText}
    word={loaded.words[selected]}
    readings={readingsOf(token, loaded.wordsById)}
    sentence={sentence.text}
    pieces={piecesAt(loaded.tokens, loaded.words, sentence.range)}
    help={loaded.helpAt(selected)}
    textId={savedText.value.id}
    words={loaded.result?.words ?? []}
    addedKeys={loaded.addedKeys}
    onAdded={loaded.markAdded}
    onReading={chooseReading}
    onKnown={(word, isKnown) => loaded.setKnown([word], isKnown)}
    onClose={closeWord}
  />
{:else if isPlayerOpen()}
  <PlayerBar {player} />
{/if}
