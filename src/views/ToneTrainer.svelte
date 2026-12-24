<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import ReadButton from '@/components/ReadButton.svelte'
  import ToneOverview from '@/components/ToneOverview.svelte'
  import ToneGroups from '@/components/ToneGroups.svelte'
  import ToneQuestion from '@/components/ToneQuestion.svelte'
  import ToneSheet from '@/components/ToneSheet.svelte'
  import ToneTrainingSheet from '@/components/ToneTrainingSheet.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import TrainingStep from '@/components/TrainingStep.svelte'
  import VoiceHelp from '@/components/VoiceHelp.svelte'
  import WordLines from '@/components/WordLines.svelte'
  import { TonesApi } from '@/lib/api/tones'
  import { hasChineseVoice, readAloud, stopReading } from '@/lib/speech/tts'
  import {
    chooseRound,
    countGroups,
    reasonFor,
    soundOf,
    type Sound,
  } from '@/lib/tones/training'
  import type { Reason } from '@/lib/training/choices'
  import type { TonesDto } from '@/server/api/tones/tones.schema'
  import { isFooterHidden } from '@/stores/app'
  import { saveToneAnswer, toneTraining } from '@/stores/tones'
  import { loadUserSettings } from '@/stores/user-settings'
  import { SlidersHorizontal } from '@lucide/svelte'

  const REASONS: Record<Reason, string> = {
    chosen: 'you chose it',
    missed: 'missed lately',
    new: 'not heard yet',
    learning: 'getting there',
    refresh: 'to refresh',
  }

  let words = $state.raw<TonesDto.Word[] | null>(null)
  let hasVoice = $state<boolean>(true)
  let isLoading = $state<boolean>(true)

  let round = $state.raw<TonesDto.Word[]>([])
  let position = $state<number>(0)
  const NONE_ALIKE: TonesDto.Alike = { words: [], written: [], chars: [] }
  /** Words like those of the round in other tones, to compare after a mistake. */
  let alike = $state.raw<TonesDto.Alike>(NONE_ALIKE)
  // the rarer ones last, so that they only win if they are more similar
  const comparable = $derived([...(words ?? []), ...alike.words])
  let missed = $state<TonesDto.Word[]>([])
  const current = $derived(round[position])
  /** As they were before the round, because the answers change them. */
  let reasons = $state.raw<ReadonlyMap<number, Reason>>(new Map())
  /** Whether the chosen group had no tones for this round. */
  let isFromAll = $state<boolean>(false)
  let isChoosing = $state<boolean>(false)
  let open = $state<Sound | null>(null)
  const canStart = $derived(countGroups(toneTraining.value).all > 0)

  $effect(() => stopReading)
  $effect(() => {
    isFooterHidden.value = round.length > 0
    return () => (isFooterHidden.value = false)
  })

  async function load() {
    isLoading = true
    ;[words, hasVoice] = await Promise.all([
      words ?? TonesApi.words(),
      hasChineseVoice(),
      loadUserSettings(),
    ])
    isLoading = false
  }
  load()

  // Safari allows sound only during a tap, so both speak at once.
  function start() {
    const training = toneTraining.value
    isChoosing = false
    round = chooseRound(words ?? [], training)
    reasons = new Map(
      round.map((word) => [word.id, reasonFor(soundOf(word)!, training)]),
    )
    isFromAll = countGroups(training)[training.group] === 0
    position = 0
    missed = []
    speak()
    loadAlike(round)
  }

  /** The round does not wait for them: without them, less similar words are compared. */
  async function loadAlike(asked: TonesDto.Word[]) {
    alike = NONE_ALIKE
    if (!asked.length) return
    const loaded = await TonesApi.alike(asked.map(({ id }) => id))
    if (round === asked) alike = loaded ?? NONE_ALIKE
  }

  function next() {
    position += 1
    speak()
  }

  function leave() {
    stopReading()
    round = []
  }

  function speak() {
    if (current) readAloud(current.charText)
    else stopReading()
  }

  function answer(word: TonesDto.Word, isRight: boolean) {
    saveToneAnswer({ id: word.id, sound: soundOf(word)!, isRight })
    if (!isRight) missed.push(word)
  }
</script>

{#snippet startButton(label: string)}
  <button
    type="button"
    class="btn preset-filled-primary-500 h-14 w-full max-w-sm rounded-full text-base"
    disabled={!canStart}
    onclick={start}
  >
    {label}
  </button>
{/snippet}

{#snippet overview()}
  <ToneOverview
    training={toneTraining.value}
    onSelect={(sound) => (open = sound)}
  />
{/snippet}

<div class="relative flex h-full flex-col">
  {#if isLoading}
    <LoadingBar />
  {/if}
  {#if round.length}
    <h1 class="sr-only">Train tones</h1>
    <TrainingHeader
      done={position}
      total={round.length}
      choiceLabel="Which tones are asked"
      onLeave={leave}
      onChoose={() => (isChoosing = true)}
    />
    {#if isFromAll && position === 0}
      <p class="px-4 text-center text-sm opacity-70" role="status">
        None are left in your group, so this round uses all.
      </p>
    {/if}
    {#if current}
      {#key current}
        <ToneQuestion
          word={current}
          words={comparable}
          sounds={alike}
          reason={REASONS[reasons.get(current.id) ?? 'refresh']}
          nextLabel={position + 1 < round.length ? 'Next word' : 'Finish'}
          onAnswer={(isRight) => answer(current, isRight)}
          onNext={next}
        />
      {/key}
    {:else}
      <TrainingStep label="Result">
        {#if missed.length === 0}
          <p class="py-4 text-center text-lg">You heard every tone right.</p>
        {:else}
          <section class="grid grid-cols-[minmax(0,1fr)] gap-2">
            <h2 class="text-lg font-medium">Worth hearing again</h2>
            <ul
              class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10"
            >
              {#each missed as word (word.id)}
                <li class="flex items-center gap-3 py-1 pl-3 pr-1">
                  <WordLines {word} />
                  <ReadButton
                    class="size-11 shrink-0"
                    charText={word.charText}
                  />
                </li>
              {/each}
            </ul>
          </section>
        {/if}
        {@render overview()}
        {#snippet actions()}
          <ToneGroups class="w-full max-w-sm" />
          {@render startButton('Another round')}
        {/snippet}
      </TrainingStep>
    {/if}
  {:else}
    <div
      class="mx-auto flex w-full max-w-md shrink-0 items-center justify-between py-2 pr-2 pl-4"
    >
      <h1 class="text-2xl font-semibold">Train tones</h1>
      {#if words?.length && hasVoice}
        <button
          type="button"
          class="btn-icon size-11 rounded-full hover:preset-tonal"
          aria-label="Which tones are asked"
          title="Which tones are asked"
          onclick={() => (isChoosing = true)}
        >
          <SlidersHorizontal class="size-5" />
        </button>
      {/if}
    </div>
    {#if words && !hasVoice}
      <div class="animate-rise-in mx-auto grid max-w-md gap-4 p-4">
        <p>
          This device has no Chinese voice yet, so there is nothing to hear.
        </p>
        <VoiceHelp />
        <button
          type="button"
          class="btn preset-tonal h-11 justify-self-center rounded-full px-6"
          disabled={isLoading}
          onclick={load}
        >
          Check again
        </button>
      </div>
    {:else if words?.length}
      <div class="min-h-0 grow overflow-y-auto overscroll-contain px-4 pb-4">
        <div
          class="animate-rise-in mx-auto grid max-w-md grid-cols-[minmax(0,1fr)] gap-6"
        >
          <p class="opacity-80">
            Hear ten words and tap the tones you heard. The words come from your
            library first.
          </p>
          {@render overview()}
        </div>
      </div>
      <!-- near the thumb, above the footer -->
      <div class="flex shrink-0 flex-col items-center gap-3 px-2 pt-2 pb-4">
        <ToneGroups class="w-full max-w-sm" />
        {@render startButton('Start')}
      </div>
    {:else if words}
      <Notice
        text="There are no words to train with, because the dictionary is empty."
      />
    {:else if !isLoading}
      <Notice
        text="The words could not be loaded."
        action="Try again"
        onAction={load}
      />
    {/if}
  {/if}
</div>

{#if isChoosing}
  <ToneTrainingSheet
    isInRound={!!current}
    onStart={start}
    onClose={() => (isChoosing = false)}
  />
{/if}

{#if open}
  <ToneSheet sound={open} onClose={() => (open = null)} />
{/if}
