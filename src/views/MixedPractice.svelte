<script lang="ts">
  import AiKeyNeeded from '@/components/AiKeyNeeded.svelte'
  import MixedChoice from '@/components/MixedChoice.svelte'
  import MixedListen from '@/components/MixedListen.svelte'
  import MixedMystery from '@/components/MixedMystery.svelte'
  import MixedOdd from '@/components/MixedOdd.svelte'
  import MixedResult from '@/components/MixedResult.svelte'
  import MixedWishes from '@/components/MixedWishes.svelte'
  import PracticeOptions from '@/components/PracticeOptions.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    allWords,
    isFinished,
    textOf,
    withAnswer,
    withoutQuestion,
    type MixedRound,
  } from '@/lib/mixed-practice/round'
  import { readAloud, stopReading } from '@/lib/speech/tts'
  import { keepToastsAbove } from '@/lib/toast-room'
  import { isFooterHidden } from '@/stores/app'
  import {
    dismissRoundWriting,
    mixedRounds,
    roundWriting,
    saveRound,
    writeRound,
  } from '@/stores/mixed-practice'
  import { followPracticeDisplay } from '@/stores/practice-display'
  import { updateUserSettings, userSettings } from '@/stores/user-settings'
  import Bot from '@lucide/svelte/icons/bot'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'

  let openId = $state<string | null>(null)
  let position = $state<number>(0)
  let words = $state.raw(new GrammarWords())
  /** Only for the next rounds, until the user leaves the screen. */
  let theme = $state<string>('')
  let isGone = false

  followPracticeDisplay(() => words)

  const round = $derived(mixedRounds.value.find(({ id }) => id === openId))
  const current = $derived(round?.questions[position])
  const wishes = $derived(userSettings.value.mixedWishes)
  const lacksTags = $derived(wishes.source === 'tags' && !wishes.tagIds.length)
  const unfinished = $derived(
    mixedRounds.value.find((saved) => !isFinished(saved)),
  )

  // what went wrong the last time
  dismissRoundWriting()

  $effect(() => () => {
    isGone = true
    stopReading()
  })
  $effect(() => {
    isFooterHidden.value = !!round
    return () => (isFooterHidden.value = false)
  })

  /** Safari allows sound only during a tap, so the tap that leads to a question reads it. */
  function show(index: number, { questions } = round!) {
    stopReading()
    position = index
    const next = questions[index]
    if (next?.kind === 'listen') readAloud(textOf(next.sentence))
  }

  /** Goes on where the user left, or starts again once it is finished. */
  function open(chosen: MixedRound) {
    openId = chosen.id
    show(isFinished(chosen) ? 0 : chosen.answers.length, chosen)
    words = new GrammarWords()
    words.load(chosen.questions.flatMap(allWords))
  }

  async function write() {
    const before = openId
    const written = await writeRound(theme)
    // the user may be in another round or on another screen by now
    if (written && !isGone && openId === before) open(written)
    else if (written)
      toaster.success({
        title: 'Your round is ready',
        description: 'It is in Mixed practice.',
      })
    else if (isGone && roundWriting.value.error)
      toaster.error({
        title: 'No round',
        description: roundWriting.value.error,
      })
  }

  function answer(isRight: boolean) {
    if (round) saveRound(withAnswer(round, isRight))
  }

  function remove() {
    if (!round) return
    const rest = withoutQuestion(round, position)
    saveRound(rest)
    show(position, rest)
  }

  function leave() {
    stopReading()
    openId = null
  }

  const stateOf = ({ questions, answers }: MixedRound) =>
    answers.length < questions.length
      ? `${answers.length} of ${questions.length} answered`
      : `${answers.filter(Boolean).length} of ${questions.length} right`
</script>

{#snippet startNew(isMain: boolean)}
  <div class="w-full max-w-sm">
    {#if roundWriting.value.needsKey}
      <AiKeyNeeded />
    {:else if roundWriting.value.error}
      <p class="animate-rise-in text-sm text-amber-300" role="alert">
        {roundWriting.value.error}
      </p>
    {/if}
  </div>
  <button
    type="button"
    class={[
      'btn w-full max-w-sm rounded-full text-base',
      isMain ? 'preset-filled-primary-500 h-14' : 'preset-tonal h-12',
    ]}
    disabled={roundWriting.value.isBusy || lacksTags}
    onclick={write}
  >
    <Bot
      class={[
        'size-5',
        roundWriting.value.isBusy && 'animate-pulse motion-reduce:animate-none',
      ]}
    />
    <span aria-live="polite">
      {roundWriting.value.isBusy ? 'Writing your round…' : 'New round'}
    </span>
  </button>
{/snippet}

<div class="relative flex h-full flex-col">
  {#if round}
    <h1 class="sr-only">Mixed practice</h1>
    <TrainingHeader
      done={position}
      total={round.questions.length}
      onLeave={leave}
    >
      <PracticeOptions />
    </TrainingHeader>
    {#if current}
      {const shared = $derived({
        words,
        nextLabel: position + 1 < round.questions.length ? 'Next' : 'Finish',
        onAnswer: answer,
        onNext: () => show(position + 1),
        onRemove: remove,
      })}
      {#key current}
        {#if current.kind === 'odd'}
          <MixedOdd question={current} {...shared} />
        {:else if current.kind === 'listen'}
          <MixedListen question={current} {...shared} />
        {:else if current.kind === 'mystery'}
          <MixedMystery question={current} {...shared} />
        {:else}
          <MixedChoice question={current} {...shared} />
        {/if}
      {/key}
    {:else}
      <MixedResult {round} {words} onRepeat={() => open(round)}>
        {#snippet newRound()}{@render startNew(true)}{/snippet}
      </MixedResult>
    {/if}
  {:else}
    <h1 class="mx-auto w-full max-w-md px-4 py-3 text-2xl font-semibold">
      Mixed practice
    </h1>
    <div class="min-h-0 grow overflow-y-auto overscroll-contain px-4 pb-4">
      <div
        class="animate-rise-in mx-auto grid max-w-md grid-cols-[minmax(0,1fr)] gap-6"
      >
        <p>
          AI writes questions about words that you are still learning. Your
          schedule does not change.
        </p>
        <MixedWishes
          {wishes}
          {theme}
          onChange={(patch) =>
            updateUserSettings({ mixedWishes: { ...wishes, ...patch } })}
          onTheme={(next) => (theme = next)}
        />
        <p class="text-sm">
          A new round sends AI these choices, up to 150 words that you know and
          the words it is about.
        </p>
        {#if mixedRounds.value.length}
          <section class="grid grid-cols-[minmax(0,1fr)] gap-2">
            <h2 class="heading text-lg">Your last rounds</h2>
            <ul
              class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10"
            >
              {#each mixedRounds.value as saved (saved.id)}
                <li>
                  <button
                    type="button"
                    class="flex min-h-14 w-full items-center gap-3 py-2 pl-3.5 text-left"
                    onclick={() => open(saved)}
                  >
                    <span class="min-w-0 flex-1">
                      <span class="block">{saved.theme}</span>
                      <span class="block text-sm text-secondary-300">
                        {stateOf(saved)}
                      </span>
                    </span>
                    <span class="flex size-11 items-center justify-center">
                      <ChevronRight class="size-5 opacity-60" />
                    </span>
                  </button>
                </li>
              {/each}
            </ul>
          </section>
        {/if}
      </div>
    </div>
    <!-- near the thumb, above the footer -->
    <div
      class="flex shrink-0 flex-col items-center gap-3 px-2 pt-2 pb-4"
      {@attach keepToastsAbove}
    >
      {@render startNew(!unfinished)}
      {#if unfinished}
        <button
          type="button"
          class="btn preset-filled-primary-500 h-14 w-full max-w-sm rounded-full text-base"
          onclick={() => open(unfinished)}
        >
          Continue
        </button>
      {/if}
    </div>
  {/if}
</div>
