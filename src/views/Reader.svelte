<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import ReaderInput from '@/components/ReaderInput.svelte'
  import ReaderPage from '@/components/ReaderPage.svelte'
  import ReaderWords from '@/components/ReaderWords.svelte'
  import ReaderTexts from '@/components/ReaderTexts.svelte'
  import ReaderToolbar, {
    type ReaderTab,
  } from '@/components/ReaderToolbar.svelte'
  import TextRound from '@/components/TextRound.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import WriteTextForm from '@/components/WriteTextForm.svelte'
  import { ReaderApi } from '@/lib/api/reader'
  import { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { cutText } from '@/lib/reader/reading'
  import type { TextWishes } from '@/lib/reader/text-wishes'
  import { createLatest } from '@/lib/search/search-state'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { isFooterHidden } from '@/stores/app'
  import { pointForText } from '@/stores/grammar'
  import {
    followServer,
    isTextOpen,
    openText,
    savedText,
    textList,
    updateSavedText,
  } from '@/stores/reader'
  import { keepDraft, keepEdit } from '@/stores/reader-drafts'
  import { saveHelp } from '@/stores/text-help'
  import { updateUserSettings, userSettings } from '@/stores/user-settings'
  import {
    announceWriting,
    NO_ROOM,
    saveWrittenAgain,
    writeText,
    type SavedWrittenText,
  } from '@/stores/written-text'
  import { untrack } from 'svelte'

  const text = $derived(cutText(savedText.value.text))
  const latestOpen = createLatest()
  /** False once the user went to another screen. */
  let isHere = true

  const loaded = new LoadedText()
  /** What is shown. It starts with the texts, and returns to one that was left open. */
  let mode = $state<'text' | 'practice' | 'texts' | 'new' | 'write' | 'edit'>(
    isTextOpen.value && savedText.value.text.trim() ? 'text' : 'texts',
  )
  /** Grammar points that the text by AI should use, from where the user came. */
  let wishedPoints = $state.raw<string[]>([])
  let isOpening = $state<boolean>(false)
  let isSaving = $state<boolean>(false)
  let tab = $state<ReaderTab>('text')
  let page = $state<ReaderPage>()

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
    isTextOpen.value = false
    wishedPoints = points
    leaveTexts('write')
  }

  function open(
    input: string,
    meta: NonNullable<Parameters<typeof openText>[1]>,
  ) {
    const { id = null, title } = meta
    mode = 'text'
    tab = 'text'
    if (id === savedText.value.id && cutText(input) === text) {
      const { origin = 'user', isFinished = false } = meta
      updateSavedText({ title: title ?? '', origin, isFinished })
      isTextOpen.value = true
      return
    }
    loaded.addedKeys.clear()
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

  function write(wishes: TextWishes, topic: string, points?: string[]) {
    // coming from a grammar point is not a choice for the next texts
    const isFromPoint = wishedPoints.length > 0 && wishes.grammar === 'own'
    const { grammar } = isFromPoint ? userSettings.value.textWishes : wishes
    updateUserSettings({ textWishes: { ...wishes, grammar } })
    showWritten(writeText(wishes, { topic, points }))
  }

  /** Opens the text if the user still waits for it. The list loads it by itself. */
  async function showWritten(request: Promise<SavedWrittenText | undefined>) {
    const written = await request
    if (written) keepDraft({ topic: '' })
    if (!isHere || ['text', 'practice', 'edit', 'new'].includes(mode))
      announceWriting(written)
    else if (written && mode === 'write')
      open(written.content, { ...written, origin: 'ai' })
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
      saveHelp(id, saving)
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
    keepEdit(savedText.value.text)
    updateSavedText({ text: input, title })
    mode = 'text'
  }

  function showTexts() {
    isTextOpen.value = false
    mode = 'texts'
  }

  function handleTexts(texts: ReaderDto.SavedText[]) {
    const { id } = savedText.value
    // deleted here or on another device
    if (id !== null && !texts.some((text) => text.id === id)) openText('')
    followServer(texts)
  }

  // more room to read; the arrow above the text leads back to the footer
  $effect(() => {
    isFooterHidden.value = (mode === 'text' || mode === 'practice') && !!text
    return () => (isFooterHidden.value = false)
  })

  $effect(() => {
    const wanted = text
    untrack(() => loaded.load(wanted))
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

<div
  class="card preset-filled-surface-50-950 relative flex h-full flex-col overflow-hidden rounded-lg"
>
  {#if loaded.isLoading && mode === 'text'}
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
      onCancel={() => (mode = 'text')}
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
      ai={{
        onWrite: () => startWriting(),
        onWriteDaily: () =>
          showWritten(
            writeText(userSettings.value.textWishes, { isDaily: true }),
          ),
        onSaveAgain: () => showWritten(saveWrittenAgain()),
      }}
      onTexts={handleTexts}
    />
  {:else if mode === 'practice'}
    <TextRound {loaded} onLeave={() => (mode = 'text')} />
  {:else}
    <ReaderToolbar
      {tab}
      toLearn={loaded.countToLearn}
      isPlayerOpen={!!page?.isPlayerOpen()}
      isPlayerShown={!!page?.isPlayerShown()}
      onPlayer={() => page?.togglePlayer()}
      onPrepareAgain={loaded.helpState?.help && !loaded.helpState.isLoading
        ? () => loaded.prepare(true)
        : undefined}
      onTab={(next) => (tab = next)}
      onBack={showTexts}
      onEdit={() => {
        if (!isSaving) mode = 'edit'
      }}
    />

    <div class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
      {#if !loaded.result}
        {#if !loaded.isLoading}
          <Notice
            text="The text could not be loaded."
            action="Try again"
            onAction={() => loaded.load(text)}
          />
        {/if}
      {:else if tab === 'new'}
        <div
          class="flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)]"
        >
          <ReaderWords {loaded} />
        </div>
      {:else}
        <ReaderPage
          bind:this={page}
          {loaded}
          {isSaving}
          onSave={save}
          onPractice={() => (mode = 'practice')}
        />
      {/if}
    </div>
  {/if}
</div>
