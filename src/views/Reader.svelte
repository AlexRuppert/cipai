<script lang="ts" module>
  import { onOtherUser } from '@/lib/auth/user-change'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'

  /** Shown at once when the user returns, while what they know is loaded again. */
  let last: { text: string; result: ReaderDto.Output } | null = null
  onOtherUser(() => (last = null))
</script>

<script lang="ts">
  import FilterChip from '@/components/FilterChip.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import ReaderInput from '@/components/ReaderInput.svelte'
  import NewWordsPicker from '@/components/NewWordsPicker.svelte'
  import Notice from '@/components/Notice.svelte'
  import ReaderText from '@/components/ReaderText.svelte'
  import ReaderTexts from '@/components/ReaderTexts.svelte'
  import ReaderWord from '@/components/ReaderWord.svelte'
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
    withKnown,
    wordOf,
  } from '@/lib/reader/reading'
  import { MAX_SAVED_TEXTS, PINYIN_MODES } from '@/lib/reader/saved-text'
  import { createLatest } from '@/lib/search/search-state'
  import { readAloud } from '@/lib/speech/tts'
  import {
    followServer,
    openText,
    savedText,
    updateSavedText,
  } from '@/stores/reader'
  import {
    BookmarkPlus,
    LibraryBig,
    Pencil,
    Volume2,
    VolumeX,
  } from '@lucide/svelte'
  import { tick, untrack } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'

  const text = $derived(cutText(savedText.value.text))
  const isCut = $derived(savedText.value.text.trim().length > MAX_TEXT_LENGTH)
  const latestLoad = createLatest()

  let result = $state.raw<ReaderDto.Output | null>(null)
  let isLoading = $state<boolean>(false)
  /** What is shown. Without an open text, the user first chooses or adds one. */
  let mode = $state<'text' | 'texts' | 'new' | 'edit'>(
    savedText.value.text.trim() ? 'text' : 'texts',
  )
  let hasTexts = $state<boolean>(false)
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

  async function load(wanted: string) {
    const isCurrent = latestLoad.start()
    const isShown = last?.text === wanted
    result = isShown ? last!.result : null
    if (isShown) restorePosition()
    if (!wanted) return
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

  function open(input: string, id: number | null) {
    clearTimeout(positionTimer)
    mode = 'text'
    selected = null
    tab = 'text'
    if (id !== null && id === savedText.value.id) return restorePosition()
    addedKeys.clear()
    openText(input, id)
  }

  /** The text is shown at once and saved meanwhile. */
  function add(input: string) {
    open(input, null)
    save()
  }

  async function save() {
    if (isSaving) return
    const saving = text
    isSaving = true
    const id = await ReaderApi.addText(saving)
    isSaving = false
    if (id === 'full') {
      toaster.error({
        title: 'Not saved',
        description: `You have ${MAX_SAVED_TEXTS} texts. Delete one to save this one.`,
      })
    } else if (id !== 'failed' && text === saving) updateSavedText({ id })
  }

  async function changeText(input: string) {
    const { id } = savedText.value
    if (id !== null && cutText(input) !== text) {
      isSaving = true
      const isSaved = await ReaderApi.changeText(id, cutText(input))
      isSaving = false
      if (!isSaved) return
    }
    selected = null
    updateSavedText({ text: input })
    mode = 'text'
    restorePosition()
  }

  function showTexts() {
    clearTimeout(positionTimer)
    selected = null
    mode = 'texts'
  }

  function handleTexts(texts: ReaderDto.SavedText[]) {
    const { id } = savedText.value
    // deleted here or on another device
    if (id !== null && !texts.some((text) => text.id === id)) openText('')
    followServer(texts)
    hasTexts = texts.length > 0
    if (!hasTexts && !text) mode = 'new'
  }

  function openTab(next: typeof tab) {
    selected = null
    tab = next
    if (next === 'text') restorePosition()
  }

  function changePinyin() {
    const next = PINYIN_MODES.indexOf(savedText.value.pinyin) + 1
    updateSavedText({ pinyin: PINYIN_MODES[next % PINYIN_MODES.length] })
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
    return true
  }

  function chooseReading({ charText, id }: ReaderDto.Word) {
    updateSavedText({
      readings: { ...savedText.value.readings, [charText]: id },
    })
  }

  $effect(() => {
    const wanted = text
    untrack(() => load(wanted))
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
  {#if isLoading}
    <LoadingBar />
  {/if}

  {#if mode === 'new'}
    <ReaderInput
      initialText=""
      onRead={add}
      onCancel={text || hasTexts ? () => (mode = 'texts') : undefined}
    />
  {:else if mode === 'edit'}
    <ReaderInput
      initialText={savedText.value.text}
      onRead={changeText}
      {isSaving}
      onCancel={() => {
        mode = 'text'
        restorePosition()
      }}
    />
  {:else if mode === 'texts' || !text}
    <ReaderTexts
      currentId={savedText.value.id}
      onOpen={({ id, content }) => open(content, id)}
      onNew={() => (mode = 'new')}
      onTexts={handleTexts}
      onClose={text
        ? () => {
            mode = 'text'
            restorePosition()
          }
        : undefined}
    />
  {:else}
    <div class="mx-auto flex w-full max-w-3xl items-center gap-1 px-2 pt-1">
      <FilterChip isOn={tab === 'text'} onclick={() => openTab('text')}>
        Text
      </FilterChip>
      <FilterChip isOn={tab === 'new'} onclick={() => openTab('new')}>
        {newWords.length} new
      </FilterChip>
      <span class="flex-1"></span>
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
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label="Change this text"
        title="Change this text"
        disabled={isSaving}
        onclick={() => (mode = 'edit')}
      >
        <Pencil class="size-5" />
      </button>
      <button
        type="button"
        class="btn-icon size-11 shrink-0"
        aria-label="My texts"
        title="My texts"
        onclick={showTexts}
      >
        <LibraryBig class="size-5" />
      </button>
    </div>
    {#if tab === 'text'}
      {const { sound, tones, levels, pinyin } = $derived(savedText.value)}
      <div
        class="mx-auto flex w-full max-w-3xl gap-1 overflow-x-auto px-2"
        role="group"
        aria-label="How the text is shown"
      >
        <FilterChip
          isOn={sound}
          label="Read tapped words aloud"
          onclick={() => updateSavedText({ sound: !sound })}
        >
          {#if sound}<Volume2 class="size-4" />{:else}<VolumeX
              class="size-4"
            />{/if}
        </FilterChip>
        <FilterChip
          isOn={tones}
          onclick={() => updateSavedText({ tones: !tones })}
        >
          Tones
        </FilterChip>
        <FilterChip
          isOn={levels}
          onclick={() => updateSavedText({ levels: !levels })}
        >
          Levels
        </FilterChip>
        <FilterChip onclick={changePinyin}>Pinyin: {pinyin}</FilterChip>
      </div>
    {/if}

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
          <h1 class="text-lg font-medium">{describeText(amounts)}</h1>
          {#if amounts.total}
            <div
              class="my-1.5 flex h-2 overflow-hidden rounded-full bg-surface-500/30"
              aria-hidden="true"
            >
              {#each [{ part: amounts.known, color: 'bg-emerald-400' }, { part: amounts.learning, color: 'bg-amber-400' }] as { part, color }}
                <span
                  class={[
                    color,
                    'transition-[width] duration-300 motion-reduce:transition-none',
                  ]}
                  style:width={`${(part / amounts.total) * 100}%`}
                ></span>
              {/each}
            </div>
            <p class="mb-2 flex flex-wrap gap-x-4 text-sm opacity-80">
              <span>{amounts.distinct.known} known</span>
              <span class="border-b-2 border-amber-400">
                {amounts.distinct.learning} learning
              </span>
              <span class="border-b-2 border-dashed border-sky-400">
                {amounts.distinct.new} new
              </span>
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
        </div>
        {#if selected !== null && tokens[selected]}
          {const token = $derived(tokens[selected])}
          <ReaderWord
            text={token.text}
            pinyinText={token.pinyinText}
            word={words[selected]}
            readings={readingsOf(token, wordsById)}
            sentence={sentenceAt(tokens, selected)}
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
