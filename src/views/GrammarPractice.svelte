<script lang="ts">
  import ActionButton from '@/components/ActionButton.svelte'
  import GrammarChoice from '@/components/GrammarChoice.svelte'
  import GrammarOrder from '@/components/GrammarOrder.svelte'
  import GrammarRoundResult from '@/components/GrammarRoundResult.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import PracticeOptions from '@/components/PracticeOptions.svelte'
  import WritingState from '@/components/WritingState.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import { practiceData } from '@/lib/grammar/practice-data'
  import { hasHanzi, readWords, type GrammarPoint } from '@/lib/grammar/grammar'
  import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { grammarPoints } from '@/lib/grammar/points'
  import type { SavedSentence } from '@/lib/grammar/own-sentences'
  import {
    makeRound,
    POINTS_IN_ROUND,
    questionsPerPoint,
    type GrammarQuestion,
  } from '@/lib/grammar/practice'
  import { resultInRound, sortForPractice } from '@/lib/grammar/results'
  import { goRoute, leaveTo } from '@/routes'
  import { grammarStates, loadGrammarStates } from '@/stores/grammar'
  import { followPracticeDisplay } from '@/stores/practice-display'
  import { syncTraining } from '@/stores/training'
  import {
    correctGrammarResult,
    grammarResults,
    saveGrammarResult,
  } from '@/stores/grammar-results'
  import {
    dismissSentences,
    loadOwnSentences,
    ownSentences,
    removeSentence,
    saveSentencesAgain,
    sentenceWriting,
    writeSentences,
  } from '@/stores/grammar-sentences'
  import Bot from '@lucide/svelte/icons/bot'

  let isLoading = $state<boolean>(true)
  let round = $state.raw<GrammarQuestion[]>([])
  let position = $state<number>(0)
  /** The points that the round is about. */
  let points = $state.raw<GrammarPoint[]>([])
  /** Whether each answer so far was right. */
  let answers = $state.raw<ReadonlyMap<GrammarQuestion, boolean>>(new Map())
  /** From before the round, in case its answers do not count after all. */
  let resultsBefore = grammarResults.value
  let words = $state.raw(new GrammarWords())

  followPracticeDisplay(() => words)

  const current = $derived(round[position])
  const learning = $derived(
    Object.entries(grammarStates.value ?? {}).flatMap(([id, state]) =>
      state === 'learning' && grammarPoints.has(id) ? [id] : [],
    ),
  )

  /** With whether all answers were right. */
  const answeredPoints = $derived(
    new Map(
      [...answers.keys()].map(({ id }) => [
        id,
        [...answers].every(
          ([question, isRight]) => question.id !== id || isRight,
        ),
      ]),
    ),
  )

  const nextPoints = () =>
    sortForPractice(learning, grammarResults.value)
      .flatMap((id) => grammarPoints.get(id) ?? [])
      .slice(0, POINTS_IN_ROUND)

  function start(about = nextPoints(), fresh: SavedSentence[] = []) {
    points = about
    const own = ownSentences.value ?? []
    round = makeRound(points, practiceData, {
      own,
      fresh: new Set(fresh.map(({ id }) => id)),
    })
    position = 0
    answers = new Map()
    resultsBefore = grammarResults.value
    words = new GrammarWords()
    // for the entries of all words that an answer shows
    words.load(
      [
        ...points.flatMap(({ marked }) => Object.values(marked)),
        ...round.map(({ marked }) => marked),
      ]
        .flatMap(readWords)
        .filter(({ text }) => hasHanzi(text)),
    )
  }

  async function load() {
    isLoading = true
    await Promise.all([
      grammarStates.value ?? loadGrammarStates(),
      // without them, the round has only the sentences of the app
      loadOwnSentences(),
      syncTraining(),
    ])
    isLoading = false
    if (learning.length) start()
  }
  // what went wrong elsewhere; sentences that are not saved yet stay
  if (!sentenceWriting.value.unsaved) dismissSentences()
  load()

  function answer(isRight: boolean) {
    const question = current!
    answers = new Map(answers).set(question, isRight)
    const result = resultInRound(question.id, round, answers)
    if (result !== null) saveGrammarResult(question.id, result)
  }

  /** The sentence is bad, so that its answer does not count. The next question follows. */
  async function remove(question: GrammarQuestion) {
    const sentence = ownSentences.value?.find((s) => s.id === question.ownId)
    if (!sentence || !(await removeSentence(sentence))) return
    // the user may have gone on meanwhile
    const index = round.indexOf(question)
    if (index < 0) return
    round = round.toSpliced(index, 1)
    if (index < position) position -= 1
    answers = new Map([...answers].filter(([other]) => other !== question))
    correctGrammarResult(
      question.id,
      resultsBefore,
      resultInRound(question.id, round, answers),
    )
  }

  /** Whether the user is in the middle of a round, which must not be replaced. */
  const isUnderWay = () => answers.size > 0 && position < round.length

  function use(about: GrammarPoint[], fresh: SavedSentence[] | undefined) {
    if (!fresh?.length) return
    if (isUnderWay())
      toaster.success({ title: 'New sentences are ready for the next round' })
    else start(about, fresh)
  }

  async function write() {
    const about = answers.size ? nextPoints() : points
    use(about, await writeSentences(about, questionsPerPoint(about.length)))
  }

  async function saveAgain() {
    const about = points
    use(about, await saveSentencesAgain())
  }

  const next = () => (position += 1)
</script>

{#snippet writingState()}
  <WritingState
    status={sentenceWriting.value}
    name="sentences"
    onSaveAgain={saveAgain}
    onDismiss={dismissSentences}
  />
{/snippet}

<div class="relative flex h-full flex-col">
  {#if isLoading}<LoadingBar />{/if}
  <h1 class="sr-only">Practice grammar</h1>
  <TrainingHeader
    done={position}
    total={round.length}
    onLeave={() => leaveTo('/grammar')}
  >
    {#if current}<PracticeOptions />{/if}
  </TrainingHeader>
  {#if current && position === 0}
    <div class="shrink-0 px-4 md:mx-auto md:w-full md:max-w-lg">
      {#if !sentenceWriting.value.isBusy}
        <ActionButton
          label="New sentences with my words with AI"
          onclick={write}
        >
          <Bot class="size-4" />
          New sentences with my words
        </ActionButton>
      {/if}
      {@render writingState()}
    </div>
  {/if}
  {#if current}
    {const question = $derived(current)}
    {const onRemove = $derived(
      question.ownId === undefined ? undefined : () => remove(question),
    )}
    {const nextLabel = $derived(
      position + 1 < round.length ? 'Next' : 'Finish',
    )}
    {#key current}
      {#if current.kind === 'order'}
        <GrammarOrder
          question={current}
          {words}
          {nextLabel}
          onAnswer={answer}
          onNext={next}
          {onRemove}
        />
      {:else}
        <GrammarChoice
          question={current}
          {words}
          {nextLabel}
          onAnswer={answer}
          onNext={next}
          {onRemove}
        />
      {/if}
    {/key}
  {:else if round.length}
    <GrammarRoundResult
      points={answeredPoints}
      canStart={learning.length > 0}
      onStart={() => start()}
      onWrite={write}
      {writingState}
      isWriting={!!sentenceWriting.value.isBusy}
    />
  {:else if !isLoading && !grammarStates.value}
    <Notice
      text="Your grammar points could not be loaded."
      action="Try again"
      onAction={load}
    />
  {:else if !isLoading}
    <Notice
      text="Rounds ask about the points you are learning. Put some into learning first."
      action="Choose grammar points"
      onAction={() => goRoute('/grammar')}
    />
  {/if}
</div>
