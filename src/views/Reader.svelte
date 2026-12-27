<script lang="ts" module>
  import { onOtherUser } from '@/lib/auth/user-change'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'

  /** Shown at once when the user returns, while what they know is loaded again. */
  let last: { text: string; result: ReaderDto.Output } | null = null
  onOtherUser(() => (last = null))
</script>

<script lang="ts">
  import ActionMenu from '@/components/ActionMenu.svelte'
  import KnownBar from '@/components/KnownBar.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import PinyinButton from '@/components/PinyinButton.svelte'
  import ReaderInput from '@/components/ReaderInput.svelte'
  import NewWordsPicker from '@/components/NewWordsPicker.svelte'
  import Notice from '@/components/Notice.svelte'
  import ReaderText from '@/components/ReaderText.svelte'
  import ReaderTexts from '@/components/ReaderTexts.svelte'
  import ReaderWord from '@/components/ReaderWord.svelte'
  import WriteTextForm from '@/components/WriteTextForm.svelte'
  import { aiBadge } from '@/components/InfoCard.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { ReaderApi } from '@/lib/api/reader'
  import {
    countWords,
    cutText,
    describeText,
    findNewWords,
    MAX_TEXT_LENGTH,
    measureText,
    readingsOf,
    sentenceAt,
    statusOf,
    STATUS_MARKS,
    withKnown,
    wordOf,
  } from '@/lib/reader/reading'
  import { piecesAt } from '@/lib/reader/sentence-parts'
  import type { TextWishes } from '@/lib/reader/text-wishes'
  import { createLatest } from '@/lib/search/search-state'
  import { findOtherReadings } from '@/lib/characters/other-readings'
  import { readAloud } from '@/lib/speech/tts'
  import {
    knownCharacters,
    loadKnownCharacters,
  } from '@/stores/known-characters'
  import { pointForText } from '@/stores/grammar'
  import {
    followServer,
    isTextOpen,
    openText,
    savedText,
    textList,
    updateSavedText,
  } from '@/stores/reader'
  import {
    loadExplanations,
    saveExplanations,
  } from '@/stores/sentence-explanations'
  import { keepDraft } from '@/stores/reader-drafts'
  import { updateUserSettings, userSettings } from '@/stores/user-settings'
  import {
    announceWriting,
    NO_ROOM,
    saveWrittenAgain,
    writeText,
    type SavedWrittenText,
  } from '@/stores/written-text'
  import ArrowLeft from '@lucide/svelte/icons/arrow-left'
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus'
  import Check from '@lucide/svelte/icons/check'
  import Circle from '@lucide/svelte/icons/circle'
  import Highlighter from '@lucide/svelte/icons/highlighter'
  import Palette from '@lucide/svelte/icons/palette'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import Pencil from '@lucide/svelte/icons/pencil'
  import { tick, untrack } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'

  const text = $derived(cutText(savedText.value.text))
  const isCut = $derived(savedText.value.text.trim().length > MAX_TEXT_LENGTH)
  const latestLoad = createLatest()
  const latestOpen = createLatest()
  /** False once the user went to another screen. */
  let isHere = true

  let result = $state.raw<ReaderDto.Output | null>(null)
  let isLoading = $state<boolean>(false)
  /** What is shown. It starts with the texts, and returns to one that was left open. */
  let mode = $state<'text' | 'texts' | 'new' | 'write' | 'edit'>(
    isTextOpen.value && savedText.value.text.trim() ? 'text' : 'texts',
  )
  /** Grammar points that the text by AI should use, from where the user came. */
  let wishedPoints = $state.raw<string[]>([])
  let isOpening = $state<boolean>(false)
  let isSaving = $state<boolean>(false)
  let tab = $state<'text' | 'new'>('text')
  /** Index of the token whose details are open. */
  let selected = $state<number | null>(null)
  let scroller = $state<HTMLElement>()
  let drawnText = $state<ReaderText>()
  const addedKeys = new SvelteSet<string>()

  const tokens = $derived(result?.tokens ?? [])
  const wordsById = $derived(new Map(result?.words.map((w) => [w.id, w])))
  const words = $derived(
    tokens.map((token) => wordOf(token, wordsById, savedText.value.readings)),
  )
  const counts = $derived(countWords(words))
  const amounts = $derived(measureText(counts))
  const newWords = $derived(findNewWords(counts))
  const hasOtherReadings = $derived(
    counts.some(
      ({ word }) =>
        statusOf(word) !== 'known' &&
        findOtherReadings(word, knownCharacters.value).length > 0,
    ),
  )

  async function load(wanted: string) {
    const isCurrent = latestLoad.start()
    const isShown = last?.text === wanted
    result = isShown ? last!.result : null
    if (isShown) restorePosition()
    if (!wanted) return
    loadKnownCharacters()
    loadExplanations(savedText.value.id, wanted)
    isLoading = true
    const loaded = await ReaderApi.read(wanted)
    if (!isCurrent()) return
    isLoading = false
    if (!loaded) return
    show(loaded)
    if (!isShown) restorePosition()
  }

  function show(next: ReaderDto.Output) {
    result = next
    last = { text, result: next }
  }

  async function restorePosition() {
    const { position } = savedText.value
    await tick()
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
    positionTimer = setTimeout(() => updateSavedText({ position }), 300)
  }

  /** The list has only the beginning of each text. */
  async function openSaved(id: number) {
    const isCurrent = latestOpen.start()
    isOpening = true
    const saved = await ReaderApi.getText(id)
    if (!isCurrent()) return
    isOpening = false
    if (saved) open(saved.content, { ...saved, id })
  }

  function leaveTexts(next: 'new' | 'write') {
    latestOpen.start()
    isOpening = false
    mode = next
  }

  function startWriting(points: string[] = []) {
    selected = null
    isTextOpen.value = false
    wishedPoints = points
    leaveTexts('write')
  }

  function open(
    input: string,
    meta: NonNullable<Parameters<typeof openText>[1]>,
  ) {
    const { id = null, title } = meta
    clearTimeout(positionTimer)
    mode = 'text'
    selected = null
    tab = 'text'
    if (id === savedText.value.id && cutText(input) === text) {
      const { origin = 'user', isFinished = false } = meta
      updateSavedText({ title: title ?? '', origin, isFinished })
      isTextOpen.value = true
      restorePosition()
      return
    }
    addedKeys.clear()
    openText(input, meta)
  }

  /** The text is shown at once and saved meanwhile. */
  function add(input: string, title: string) {
    keepDraft({ text: '', title: '' })
    // so that it is not hidden when the user returns to the list
    textList.value = { ...textList.value, query: '', filter: {} }
    open(input, { title })
    save()
  }

  function write(wishes: TextWishes, topic: string, points: string[]) {
    updateUserSettings({ textWishes: wishes })
    showWritten(writeText(wishes, { topic, points }))
  }

  /** Opens the text if the user still waits for it. The list loads it by itself. */
  async function showWritten(request: Promise<SavedWrittenText | undefined>) {
    const written = await request
    if (written) keepDraft({ topic: '' })
    if (!isHere || mode === 'text' || mode === 'edit' || mode === 'new')
      announceWriting(written)
    else if (written && mode === 'write')
      open(written.content, { ...written, origin: 'ai' })
  }

  async function finish() {
    const { id, isFinished } = savedText.value
    if (id === null) return
    updateSavedText({ isFinished: !isFinished })
    const isSaved = await ReaderApi.setFinished(id, !isFinished)
    if (!isSaved && savedText.value.id === id) updateSavedText({ isFinished })
  }

  async function save() {
    if (isSaving) return
    const saving = text
    isSaving = true
    const id = await ReaderApi.addText({
      content: saving,
      title: savedText.value.title,
      origin: savedText.value.origin,
    })
    isSaving = false
    if (id === 'full') {
      toaster.error({
        title: 'Not saved',
        description: NO_ROOM,
      })
    } else if (id !== 'failed') {
      if (text === saving) updateSavedText({ id })
      saveExplanations(id, saving)
    }
  }

  async function changeText(input: string, title: string) {
    const { id, title: before } = savedText.value
    const content = cutText(input)
    if (id !== null && (content !== text || title !== before)) {
      isSaving = true
      const isSaved = await ReaderApi.changeText(id, { content, title })
      isSaving = false
      if (!isSaved) return
    }
    selected = null
    updateSavedText({ text: input, title })
    mode = 'text'
    restorePosition()
  }

  function showTexts() {
    clearTimeout(positionTimer)
    selected = null
    isTextOpen.value = false
    mode = 'texts'
  }

  function handleTexts(texts: ReaderDto.SavedText[]) {
    const { id } = savedText.value
    // deleted here or on another device
    if (id !== null && !texts.some((text) => text.id === id)) openText('')
    followServer(texts)
  }

  function openTab(next: typeof tab) {
    selected = null
    tab = next
    if (next === 'text') restorePosition()
  }

  async function select(index: number) {
    selected = selected === index ? null : index
    if (selected !== null && savedText.value.sound) {
      const { text, pinyinText } = tokens[index]!
      readAloud(text, words[index]?.pinyinText ?? pinyinText)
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

  function change(update: (words: ReaderDto.Word[]) => ReaderDto.Word[]) {
    if (!result) return
    if (isLoading) {
      // what is still being loaded does not know about this change
      latestLoad.start()
      isLoading = false
    }
    show({ ...result, words: update(result.words) })
  }

  const changeAdded = (isAdded: (word: ReaderDto.Word) => boolean) =>
    change((words) =>
      words.map((word) =>
        isAdded(word) ? { ...word, level: 0, hasFlashcards: true } : word,
      ),
    )

  function markAdded(key: string) {
    addedKeys.add(key)
    changeAdded((word) => word.key === key && word.level === null)
  }

  async function addAll(chosen: ReaderDto.Word[], tagNames: string[]) {
    const count = await FlashcardsApi.createMany(
      chosen.map(({ id }) => id),
      tagNames,
    )
    if (count === null) return false
    const ids = new Set(chosen.map(({ id }) => id))
    changeAdded(({ id }) => ids.has(id))
    return true
  }

  async function setKnown(chosen: ReaderDto.Word[], isKnown: boolean) {
    const ids = chosen.map(({ id }) => id)
    const saved = await ReaderApi.setKnown(ids, isKnown)
    if (!saved) return false
    change((words) => withKnown(words, saved, isKnown))
    loadKnownCharacters()
    return true
  }

  function chooseReading({ charText, id }: ReaderDto.Word) {
    updateSavedText({
      readings: { ...savedText.value.readings, [charText]: id },
    })
  }

  const textActions = $derived.by(() => {
    const { sound, tones, levels } = savedText.value
    const display = [
      {
        label: 'Read tapped words aloud',
        icon: Volume2,
        isOn: sound,
        onSelect: () => updateSavedText({ sound: !sound }),
      },
      {
        label: 'Color by tone',
        icon: Palette,
        isOn: tones,
        onSelect: () => updateSavedText({ tones: !tones }),
      },
      {
        label: 'Mark new and learning',
        icon: Highlighter,
        isOn: levels,
        onSelect: () => updateSavedText({ levels: !levels }),
      },
    ]
    return [
      ...(tab === 'text' ? display : []),
      {
        label: 'Change this text',
        icon: Pencil,
        onSelect: () => {
          if (!isSaving) mode = 'edit'
        },
      },
    ]
  })

  $effect(() => {
    const wanted = text
    untrack(() => load(wanted))
  })

  // also while a text is open, over which a grammar point can be shown
  $effect(() => {
    const id = pointForText.value
    if (!id) return
    pointForText.value = null
    untrack(() => startWriting([id]))
  })

  $effect(() => () => {
    isHere = false
    latestOpen.start()
  })
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && !event.defaultPrevented && selected !== null)
      closeWord()
  }}
/>

<div
  class="card preset-filled-surface-50-950 relative flex h-full flex-col overflow-hidden rounded-lg"
>
  {#if isLoading && mode === 'text'}
    <LoadingBar />
  {/if}

  {#if mode === 'new'}
    <ReaderInput
      initialText=""
      onRead={add}
      onCancel={() => {
        keepDraft({ text: '', title: '' })
        mode = 'texts'
      }}
    />
  {:else if mode === 'write'}
    <WriteTextForm
      initialWishes={userSettings.value.textWishes}
      initialPoints={wishedPoints}
      onWrite={write}
      onSaveAgain={() => showWritten(saveWrittenAgain())}
      onCancel={() => {
        keepDraft({ topic: '' })
        mode = 'texts'
      }}
    />
  {:else if mode === 'edit'}
    <ReaderInput
      initialText={savedText.value.text}
      initialTitle={savedText.value.title}
      onRead={changeText}
      {isSaving}
      onCancel={() => {
        mode = 'text'
        restorePosition()
      }}
    />
  {:else if mode === 'texts' || !text}
    <ReaderTexts
      current={savedText.value}
      {isOpening}
      onOpen={(id) => {
        if (id !== null) openSaved(id)
        else open(savedText.value.text, savedText.value)
      }}
      onNew={() => leaveTexts('new')}
      onWrite={() => startWriting()}
      onWriteDaily={() =>
        showWritten(
          writeText(userSettings.value.textWishes, { isDaily: true }),
        )}
      onSaveAgain={() => showWritten(saveWrittenAgain())}
      onTexts={handleTexts}
    />
  {:else}
    <div class="mx-auto flex w-full max-w-3xl items-center gap-1 px-1 pt-1">
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label="My texts"
        title="My texts"
        onclick={showTexts}
      >
        <ArrowLeft class="size-5" />
      </button>
      <div class="min-w-0 flex-1 sm:flex sm:justify-center">
        <SearchModeSwitch
          value={tab}
          options={[
            { value: 'text', label: 'Text' },
            { value: 'new', label: `${newWords.length} new` },
          ]}
          onChange={openTab}
        />
      </div>
      {#if savedText.value.id === null}
        <button
          type="button"
          class="btn-icon size-11 shrink-0"
          aria-label="Save this text"
          title="Save this text"
          disabled={isSaving}
          onclick={save}
        >
          <BookmarkPlus class="size-5" />
        </button>
      {/if}
      {#if tab === 'text'}
        <PinyinButton
          class="w-15 shrink-0"
          mode={savedText.value.pinyin}
          onChange={(pinyin) => updateSavedText({ pinyin })}
        />
      {/if}
      <ActionMenu label="Display and changes" actions={textActions} />
    </div>

    <div class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
      {#if !result}
        {#if !isLoading}
          <Notice
            text="The text could not be loaded."
            action="Try again"
            onAction={() => load(text)}
          />
        {/if}
      {:else if tab === 'new'}
        <NewWordsPicker
          {newWords}
          onAdd={addAll}
          onKnown={(chosen) => setKnown(chosen, true)}
        />
      {:else}
        <div
          bind:this={scroller}
          class="min-h-0 flex-1 overflow-y-auto px-3 pb-6"
          onscroll={keepPosition}
        >
          <h1 class="flex items-center gap-1.5 text-lg font-medium">
            {#if savedText.value.origin === 'ai'}{@render aiBadge()}{/if}
            {describeText(amounts)}
          </h1>
          {#if amounts.total}
            <div class="my-1.5">
              <KnownBar {...amounts} />
            </div>
            <p class="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span>{amounts.distinct.known} known</span>
              <span
                class={[
                  'rounded-t-xs border-b-2 px-1',
                  STATUS_MARKS[savedText.value.levels ? 'learning' : 'known'],
                ]}
              >
                {amounts.distinct.learning} learning
              </span>
              <span
                class={[
                  'rounded-t-xs border-b-2 px-1',
                  STATUS_MARKS[savedText.value.levels ? 'new' : 'known'],
                ]}
              >
                {amounts.distinct.new} new
              </span>
              {#if hasOtherReadings && savedText.value.levels}
                <span class="flex items-center gap-1.5">
                  <span class="size-1.5 rounded-full bg-violet-300"></span>
                  known with another reading
                </span>
              {/if}
            </p>
          {/if}
          {#if isCut}
            <p class="mb-2 text-sm text-amber-300">
              This is only the beginning, because the text is longer than
              {MAX_TEXT_LENGTH.toLocaleString('en')} characters.
            </p>
          {/if}
          <ReaderText
            bind:this={drawnText}
            {tokens}
            {words}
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
        {#if selected !== null && tokens[selected]}
          {const token = $derived(tokens[selected])}
          <ReaderWord
            text={token.text}
            pinyinText={token.pinyinText}
            word={words[selected]}
            readings={readingsOf(token, wordsById)}
            sentence={sentenceAt(tokens, selected)}
            pieces={piecesAt(tokens, words, selected)}
            textId={savedText.value.id}
            words={result.words}
            {addedKeys}
            onAdded={markAdded}
            onReading={chooseReading}
            onKnown={(word, isKnown) => setKnown([word], isKnown)}
            onClose={closeWord}
          />
        {/if}
      {/if}
    </div>
  {/if}
</div>
