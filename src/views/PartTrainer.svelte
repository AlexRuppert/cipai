<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import MainButton from '@/components/MainButton.svelte'
  import Notice from '@/components/Notice.svelte'
  import PartChoice from '@/components/PartChoice.svelte'
  import PartExamples from '@/components/PartExamples.svelte'
  import RoundResult from '@/components/RoundResult.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import TrainingStep from '@/components/TrainingStep.svelte'
  import { CharactersApi } from '@/lib/api/characters'
  import {
    MEANING_PARTS,
    type MeaningPart,
  } from '@/lib/characters/meaning-parts'
  import {
    chooseParts,
    countLearned,
    planRound,
    type PartMaterial,
    type PartStep,
  } from '@/lib/characters/part-training'
  import { leaveTo } from '@/routes'
  import { partTraining, savePartAnswer } from '@/stores/parts'
  import { syncTraining } from '@/stores/training'

  let material = $state.raw<PartMaterial[] | null>(null)
  let isLoading = $state<boolean>(true)
  let steps = $state.raw<PartStep[]>([])
  let position = $state<number>(0)
  let right = $state<number>(0)
  let missed = $state.raw<MeaningPart[]>([])

  const current = $derived(steps[position])
  const questions = $derived(steps.filter(({ kind }) => kind !== 'look').length)

  function start() {
    if (!material) return
    const training = partTraining.value
    steps = planRound(chooseParts(training), material, training)
    position = 0
    right = 0
    missed = []
  }

  async function load() {
    isLoading = true
    // with what was answered on other devices
    ;[material] = await Promise.all([CharactersApi.parts(), syncTraining()])
    isLoading = false
    start()
  }
  load()

  function answer(part: MeaningPart, isRight: boolean) {
    savePartAnswer(part.char, isRight)
    if (isRight) right += 1
    else if (!missed.includes(part)) missed = [...missed, part]
  }

  const next = () => (position += 1)
</script>

<div class="relative flex h-full flex-col">
  {#if isLoading}
    <LoadingBar />
  {/if}
  <h1 class="sr-only">Learn common parts</h1>
  <TrainingHeader
    done={position}
    total={steps.length}
    onLeave={() => leaveTo('/characters')}
  />

  {#if current}
    {#key current}
      {#if current.kind === 'look'}
        {const { part, examples } = $derived(current)}
        <TrainingStep label="A new part">
          <p class="text-center text-sm opacity-70">A new part</p>
          <p class="text-center text-7xl leading-tight" lang="zh">
            {part.char}
          </p>
          <p class="text-center text-2xl">{part.meaning}</p>
          <PartExamples {part} {examples} />
          {#snippet actions()}
            <MainButton onclick={next}>Next</MainButton>
          {/snippet}
        </TrainingStep>
      {:else}
        {const { part } = $derived(current)}
        <PartChoice
          question={current}
          nextLabel={position + 1 < steps.length ? 'Next' : 'Finish'}
          onAnswer={(isRight) => answer(part, isRight)}
          onNext={next}
        />
      {/if}
    {/key}
  {:else if steps.length}
    {#snippet rows()}
      {#each missed as { char, meaning } (char)}
        <li class="flex min-h-12 items-baseline gap-3 px-3 py-2">
          <span class="text-2xl" lang="zh">{char}</span>
          <span class="text-sm opacity-70">{meaning}</span>
        </li>
      {/each}
    {/snippet}
    <RoundResult
      {right}
      total={questions}
      rows={missed.length ? rows : undefined}
    >
      <p class="text-sm opacity-80">
        You know {countLearned(partTraining.value)} of {MEANING_PARTS.length}
        common parts.
      </p>
      {#snippet actions()}
        <MainButton onclick={start}>Another round</MainButton>
      {/snippet}
    </RoundResult>
  {:else if !isLoading}
    <Notice
      text="The parts could not be loaded."
      action="Try again"
      onAction={load}
    />
  {/if}
</div>
