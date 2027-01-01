<!-- A round to hear while walking, with the phone locked. See docs/business-logic/walking.md. -->
<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import MainButton from '@/components/MainButton.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import VoiceDownload from '@/components/VoiceDownload.svelte'
  import WalkingHardWords from '@/components/WalkingHardWords.svelte'
  import WalkingPlayer from '@/components/WalkingPlayer.svelte'
  import WalkingSummary from '@/components/WalkingSummary.svelte'
  import WalkingProgress from '@/components/WalkingProgress.svelte'
  import WalkingTextChoice from '@/components/WalkingTextChoice.svelte'
  import WalkingTextPicker from '@/components/WalkingTextPicker.svelte'
  import WalkingWordChoice from '@/components/WalkingWordChoice.svelte'
  import { WalkingApi } from '@/lib/api/walking'
  import { createLatest } from '@/lib/search/search-state'
  import { stopReading } from '@/lib/speech/tts'
  import { keepToastsAbove } from '@/lib/toast-room'
  import { describeHeard } from '@/lib/walking/seek'
  import { sentenceItem, wordItem } from '@/lib/walking/items'
  import { WalkRound } from '@/lib/walking/walk-round.svelte'
  import { naturalVoice } from '@/stores/natural-voice'
  import { savedTexts } from '@/stores/reader'
  import { syncTraining } from '@/stores/training'
  import { voiceSettings } from '@/stores/voice-settings'
  import {
    hardWords,
    lastRound,
    markWord,
    nextWords,
    savePlace,
    saveWalk,
    walk,
    type WalkContent,
  } from '@/stores/walking'
  import { untrack } from 'svelte'

  const { files, problem } = $derived(naturalVoice.value)
  const hasVoice = $derived(files === 'ready' && !problem)
  const { source, kind, size, textId } = $derived(walk.value)

  /** What is heard. Kept until the summary is left, although the next round is chosen by then. */
  let content = $state.raw<WalkContent | null>(null)
  let round = $state.raw<WalkRound | null>(null)
  let hasFailed = $state<boolean>(false)
  /** The list of texts is open. */
  let isChoosing = $state<boolean>(false)
  const latest = createLatest()

  const words = $derived(content && 'words' in content ? content.words : null)
  const text = $derived(content && 'text' in content ? content : null)
  const isBefore = $derived(!round || round.phase === 'before')
  const isPicking = $derived(
    isChoosing && isBefore && hasVoice && source === 'text',
  )
  /** The round before, if it belongs to what is chosen. */
  const repeatable = $derived.by(() => {
    const last = lastRound.value
    if (!last || !hasVoice) return null
    const fits =
      source === 'words'
        ? 'words' in last
        : 'text' in last && last.textId === textId
    return fits ? last : null
  })

  /** Chooses what comes next and creates its sounds at once, so that "Start" plays without waiting. */
  async function prepare() {
    const isCurrent = latest.start()
    round?.close()
    round = null
    content = null
    hasFailed = false
    const chosen =
      source === 'words' ? await chooseWords() : await chooseSentences()
    if (!isCurrent()) return
    hasFailed = chosen === null
    content = chosen ?? null
    if (content && hasVoice) round = createRound(content)
  }

  async function chooseWords() {
    if (nextWords.value?.kind !== kind) {
      // with what was marked on other devices
      await syncTraining()
      const words = await WalkingApi.round({ kind, last: walk.value.last })
      if (!words) return null
      nextWords.value = { kind, words }
    }
    return { words: nextWords.value.words.slice(0, size) }
  }

  /** Undefined if none is chosen. */
  async function chooseSentences() {
    const id = textId
    if (id === null) return undefined
    const text = await WalkingApi.text(id)
    if (!text) return null
    const start = walk.value.places[id] ?? 0
    // the text may have become shorter
    const first = Math.max(
      0,
      text.sentences.findIndex((sentence) => sentence.start >= start),
    )
    return { textId: id, text, first }
  }

  function createRound(content: WalkContent): WalkRound | null {
    const voice = voiceSettings.value.naturalVoice
    if ('words' in content) {
      const { words } = content
      if (!words.length) return null
      return new WalkRound({
        items: words.map((word) => wordItem(word, voice)),
        title: (index) => `Word ${index + 1} of ${words.length}`,
        onStart: () => {
          lastRound.value = content
          // after repeating the last round, those that were prepared are still new
          if (nextWords.value?.words.includes(words[0]!)) nextWords.value = null
          saveWalk({ last: words.map(({ id }) => id) })
        },
        onBack: (index) => markWord(words[index]!),
      })
    }
    const { textId, text, first } = content
    const { sentences } = text
    if (!sentences.length) return null
    return new WalkRound({
      items: sentences.map((sentence) => sentenceItem(sentence, voice)),
      first,
      title: (index) => `Sentence ${index + 1} of ${sentences.length}`,
      onStart: (first) => (lastRound.value = { ...content, first }),
      onItem: (index) => savePlace(textId, sentences[index]!.start),
      onEnd: () => savePlace(textId, null),
    })
  }

  // another choice, or the voice was downloaded
  $effect(() => {
    void [source, kind, size, textId, hasVoice]
    untrack(prepare)
  })
  $effect(() => () => {
    latest.start()
    round?.close()
  })

  function start() {
    stopReading()
    round?.start()
  }
  /** Plays at once, as its sounds are kept. Call it directly in a tap. */
  function repeat(again: WalkContent) {
    latest.start()
    round?.close()
    hasFailed = false
    content = again
    round = createRound(again)
    start()
  }
  /** In a text, before the round starts. */
  function startAt(index: number) {
    const sentence = text?.text.sentences[index]
    if (!text || !sentence) return
    round?.goTo(index)
    savePlace(text.textId, index ? sentence.start : null)
  }
  const headingOf = (id: number) =>
    savedTexts.value?.find((saved) => saved.id === id)?.heading ?? 'Text'
</script>

{#if isPicking}
  <div class="flex h-full flex-col">
    <WalkingTextPicker onClose={() => (isChoosing = false)} />
  </div>
{/if}
<!-- hidden and not removed, so that the switch that was tapped keeps its focus and the page its place -->
<div class={['h-full flex-col', isPicking ? 'hidden' : 'flex']}>
  <div class="min-h-0 grow overflow-y-auto overscroll-contain">
    <div class="page">
      <h1 class="page-title pb-2 pl-3.5">Walking</h1>
      <div class="grid grid-cols-[minmax(0,1fr)] gap-4 pb-6 pl-3.5">
        {#if round?.phase === 'playing'}
          <WalkingPlayer
            {round}
            what={text ? 'Sentence' : 'Word'}
            about={text
              ? '“Back” on your headphones repeats a sentence and lists it at the end.'
              : '“Back” on your headphones repeats a word and marks it as hard.'}
          />
        {:else if round?.phase === 'over' && words}
          <WalkingSummary words={words.filter((_, i) => round?.heard.has(i))} />
        {:else if round?.phase === 'over' && text}
          {const { sentences } = $derived(text.text)}
          <WalkingSummary
            text={{
              id: text.textId,
              heading: headingOf(text.textId),
              about: describeHeard(round.heard, sentences.length),
              last: sentences[round.position]?.start ?? null,
              repeated: sentences.filter((_, i) => round?.repeated.has(i)),
            }}
          />
        {:else if files === 'unknown'}
          <LoadingBar />
        {:else if !hasVoice}
          <p>
            Hear words or a text while you walk, with the phone locked in your
            pocket. Your schedule does not change.
          </p>
          <p>
            This needs the natural voice, as the voice of the device falls
            silent when the phone is locked.
          </p>
          <VoiceDownload />
        {:else}
          <SearchModeSwitch
            isWide
            value={source}
            options={[
              { value: 'words', label: 'Words' },
              { value: 'text', label: 'Text' },
            ]}
            onChange={(source) => {
              saveWalk({ source })
              isChoosing = source === 'text' && textId === null
            }}
          />
          {#if source === 'words'}
            <WalkingWordChoice {words} />
          {:else}
            <WalkingTextChoice
              text={text?.text ?? null}
              isInside={!!round?.position}
              onChoose={() => (isChoosing = true)}
              onFromStart={() => startAt(0)}
              onPrepared={prepare}
            />
          {/if}
        {/if}
        {#if hasFailed || round?.hasFailed}
          <p role="alert">
            {hasFailed
              ? 'This could not be loaded. Is there a connection?'
              : 'The sounds could not be created.'}
            <button
              type="button"
              class="btn preset-tonal h-11"
              onclick={prepare}
            >
              Try again
            </button>
          </p>
        {/if}
      </div>
      {#if isBefore && hardWords().length}
        <WalkingHardWords />
      {/if}
    </div>
  </div>
  {#if round || repeatable}
    <div
      class="flex shrink-0 flex-col items-center gap-2 px-4 py-2"
      {@attach keepToastsAbove}
    >
      {#if round?.phase === 'playing'}
        <MainButton isSecond onclick={() => round?.close()}>End</MainButton>
      {:else if round?.phase === 'over'}
        <MainButton isSecond onclick={() => repeatable && repeat(repeatable)}>
          Hear it again
        </MainButton>
        <MainButton onclick={prepare}>
          {text
            ? walk.value.places[text.textId]
              ? 'Go on with the text'
              : 'Back to the choice'
            : 'New round'}
        </MainButton>
      {:else}
        {#if round && !round.hasFailed}
          <div class="w-full max-w-sm">
            {#if text}
              <WalkingProgress
                position={round.position}
                created={round.created}
                total={round.total}
                what="Sentence"
                onSeek={startAt}
              />
            {:else}
              <WalkingProgress
                created={round.created}
                total={round.wanted}
                what="Word"
              />
            {/if}
          </div>
        {/if}
        {#if repeatable}
          <MainButton isSecond onclick={() => repeat(repeatable)}>
            Repeat the last round
          </MainButton>
        {/if}
        {#if round && !round.hasFailed}
          <MainButton onclick={start}>Start</MainButton>
        {/if}
      {/if}
    </div>
  {/if}
</div>
