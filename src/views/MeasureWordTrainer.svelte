<script lang="ts">
  import GrammarSentence from '@/components/GrammarSentence.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import MainButton from '@/components/MainButton.svelte'
  import MeasureWordIdea from '@/components/MeasureWordIdea.svelte'
  import MeasureWordQuestion from '@/components/MeasureWordQuestion.svelte'
  import PracticeOptions from '@/components/PracticeOptions.svelte'
  import RoundResult from '@/components/RoundResult.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import TrainingStep from '@/components/TrainingStep.svelte'
  import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    MEASURE_WORDS,
    type MeasuredNoun,
  } from '@/lib/measure-words/measure-words'
  import {
    countLearned,
    phraseOf,
    planRound,
    type MeasureQuestion,
    type MeasureStep,
  } from '@/lib/measure-words/round'
  import { statusOf } from '@/lib/reader/reading'
  import { leaveTo } from '@/routes'
  import {
    measureWordProgress,
    saveMeasureWordAnswer,
  } from '@/stores/measure-words'
  import { followPracticeDisplay } from '@/stores/practice-display'
  import { syncTraining } from '@/stores/training'

  let steps = $state.raw<MeasureStep[]>([])
  let position = $state<number>(0)
  let right = $state<number>(0)
  let missed = $state.raw<MeasuredNoun[]>([])

  const words = new GrammarWords()
  followPracticeDisplay(() => words)

  const current = $derived(steps[position])
  const questions = $derived(steps.filter(({ kind }) => kind !== 'look').length)

  function isOwn(noun: MeasuredNoun) {
    const entry = words.entry(noun)
    return !!entry && statusOf(entry) !== 'new'
  }

  function start() {
    steps = planRound(measureWordProgress.training, isOwn)
    position = 0
    right = 0
    missed = []
  }

  async function load() {
    // with what was answered on other devices; without a connection, all texts are there anyway
    await Promise.all([
      words.load([
        { text: '一', pinyin: 'yi1' },
        ...MEASURE_WORDS,
        ...MEASURE_WORDS.flatMap(({ nouns }) => nouns),
      ]),
      syncTraining(),
    ])
    start()
  }
  load()

  function answer({ measure, noun }: MeasureQuestion, isRight: boolean) {
    saveMeasureWordAnswer(measure.text, isRight)
    if (isRight) right += 1
    else missed = [...missed, noun]
  }

  const next = () => (position += 1)
</script>

<div class="relative flex h-full flex-col">
  {#if !steps.length}<LoadingBar />{/if}
  <h1 class="sr-only">Practice measure words</h1>
  <TrainingHeader
    done={position}
    total={steps.length}
    onLeave={() => leaveTo('/grammar')}
  >
    {#if current}<PracticeOptions />{/if}
  </TrainingHeader>

  {#if current}
    {#key current}
      {#if current.kind === 'look'}
        {const { measure, examples } = $derived(current)}
        <TrainingStep label="A new measure word">
          <p class="heading">A new measure word</p>
          <div class="text-lg"><MeasureWordIdea {measure} /></div>
          <ul class="divide-y divide-surface-500/20">
            {#each examples as noun (noun.text)}
              <li class="py-2">
                <GrammarSentence
                  marked={phraseOf(noun)}
                  {words}
                  translation={noun.meaning}
                />
              </li>
            {/each}
          </ul>
          {#snippet actions()}
            <MainButton onclick={next}>Next</MainButton>
          {/snippet}
        </TrainingStep>
      {:else}
        {const question = $derived(current)}
        <MeasureWordQuestion
          {question}
          {words}
          nextLabel={position + 1 < steps.length ? 'Next' : 'Finish'}
          onAnswer={(isRight) => answer(question, isRight)}
          onNext={next}
        />
      {/if}
    {/key}
  {:else if steps.length}
    {#snippet rows()}
      {#each missed as noun (noun.text)}
        <li class="px-3 py-2">
          <GrammarSentence
            marked={phraseOf(noun)}
            {words}
            translation={noun.meaning}
          />
        </li>
      {/each}
    {/snippet}
    <RoundResult
      {right}
      total={questions}
      rows={missed.length ? rows : undefined}
    >
      <p class="text-sm opacity-80">
        You know {countLearned(measureWordProgress.training)} of {MEASURE_WORDS.length}
        measure words.
      </p>
      {#snippet actions()}
        <MainButton onclick={start}>Another round</MainButton>
      {/snippet}
    </RoundResult>
  {/if}
</div>
