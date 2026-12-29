<!-- A round about one confused pair: both side by side, and then quick questions. -->
<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import MainButton from '@/components/MainButton.svelte'
  import Notice from '@/components/Notice.svelte'
  import RoundResult from '@/components/RoundResult.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import TrainingStep from '@/components/TrainingStep.svelte'
  import UntangleChoice from '@/components/UntangleChoice.svelte'
  import UntanglePair from '@/components/UntanglePair.svelte'
  import { isToldApart, pairOf, stateOf } from '@/lib/mix-ups/mix-ups'
  import { loadPairEntries, type PairEntries } from '@/lib/mix-ups/pair-words'
  import {
    canUntangle,
    pairsToUntangle,
    planUntangle,
    type Pair,
    type UntangleQuestion,
  } from '@/lib/mix-ups/untangle'
  import { parseQueryString } from '@/lib/query-params'
  import { hasChineseVoice, stopReading } from '@/lib/speech/tts'
  import { leaveTo } from '@/routes'
  import { withCorrections } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import { mixUps, today } from '@/stores/mix-ups'
  import { syncTraining } from '@/stores/training'
  import { loadUserSettings, userSettings } from '@/stores/user-settings'
  import { router } from 'svelte-spa-router'

  /** Null if they could not be loaded. */
  let entries = $state.raw<PairEntries | null>(null)
  let isLoading = $state<boolean>(true)
  let canHear = $state<boolean>(false)
  let key = $state<string | null>(null)
  let questions = $state.raw<UntangleQuestion[]>([])
  /** Null while the pair is shown. */
  let position = $state<number | null>(null)
  let right = $state<number>(0)
  /** Pairs of this visit, which do not come again by themselves. */
  let done = $state.raw<string[]>([])

  const pairFor = (wanted: string): Pair | null => {
    const [a, b] = pairOf(wanted).map((text) => entries?.get(text))
    if (!a || !b) return null
    return [
      withExplanation(withCorrections(a)),
      withExplanation(withCorrections(b)),
    ]
  }
  const pair = $derived(key === null ? null : pairFor(key))
  const current = $derived(position === null ? undefined : questions[position])

  /** The pair that needs a round most. */
  const next = $derived(
    pairsToUntangle(mixUps.value, today()).find((other) => {
      const found = done.includes(other) ? null : pairFor(other)
      return found && canUntangle(found)
    }),
  )

  const outcome = $derived.by(() => {
    const answers = key === null ? [] : mixUps.value[key]
    if (!stateOf(answers)) return 'Solved. These two are no longer a mix-up.'
    return isToldApart(answers, today())
      ? 'Tell them apart on one more day, and they are solved.'
      : 'They stay a mix-up for now.'
  })

  function open(wanted: string | undefined) {
    stopReading()
    key = wanted ?? null
    position = null
    right = 0
    questions = pair ? planUntangle(pair, { canHear }) : []
  }

  async function load() {
    isLoading = true
    const [hasVoice] = await Promise.all([
      hasChineseVoice('words'),
      loadUserSettings(),
      // with what was confused on other devices
      syncTraining(),
    ])
    // someone who reads instead of listening does not want to hear them now
    canHear = hasVoice && !userSettings.value.listenWithPinyin
    const wanted = parseQueryString(router.querystring).get('pair')
    const known = wanted && mixUps.value[wanted] ? wanted : undefined
    entries = await loadPairEntries([
      ...new Set([
        ...(known ? [known] : []),
        ...pairsToUntangle(mixUps.value, today()),
      ]),
    ])
    isLoading = false
    open(known ?? next)
  }
  load()

  function goOn() {
    stopReading()
    position = (position ?? 0) + 1
    if (position >= questions.length && key) done = [...done, key]
  }

  const leave = () => leaveTo('/mix-ups')
  $effect(() => stopReading)
</script>

<div class="relative flex h-full flex-col">
  {#if isLoading}
    <LoadingBar />
  {/if}
  <h1 class="sr-only">Untangle</h1>
  <TrainingHeader
    done={position ?? 0}
    total={questions.length}
    onLeave={leave}
  />

  {#if pair && questions.length}
    {#if position === null}
      {#key key}
        <TrainingStep label="Two that you confused">
          <p class="text-center text-sm opacity-70">You confused these two.</p>
          <UntanglePair {pair} />
          {#snippet actions()}
            <MainButton onclick={() => (position = 0)}>Start</MainButton>
          {/snippet}
        </TrainingStep>
      {/key}
    {:else if current}
      {#key current}
        <UntangleChoice
          {pair}
          question={current}
          nextLabel={position + 1 < questions.length ? 'Next' : 'Finish'}
          onAnswer={(isRight) => (right += Number(isRight))}
          onNext={goOn}
        />
      {/key}
    {:else}
      <RoundResult {right} total={questions.length}>
        <p>{outcome}</p>
        <UntanglePair {pair} />
        {#snippet actions()}
          <MainButton isSecond onclick={() => open(key!)}>Again</MainButton>
          {#if next}
            <MainButton onclick={() => open(next)}>Next pair</MainButton>
          {:else}
            <MainButton onclick={leave}>Done</MainButton>
          {/if}
        {/snippet}
      </RoundResult>
    {/if}
  {:else if !isLoading && !entries}
    <Notice
      text="The words could not be loaded."
      action="Try again"
      onAction={load}
    />
  {:else if !isLoading}
    <Notice
      text="There is nothing to untangle now."
      action="Back"
      onAction={leave}
    />
  {/if}
</div>
