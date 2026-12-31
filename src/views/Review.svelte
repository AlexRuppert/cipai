<script lang="ts">
  import MatchPairs from '@/components/MatchPairs.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import ReviewHelp from '@/components/ReviewHelp.svelte'
  import ReviewFilterDialog from '@/components/ReviewFilterDialog.svelte'
  import ReviewStep from '@/components/ReviewStep.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import SessionSummary from '@/components/SessionSummary.svelte'
  import Suggestions from '@/components/Suggestions.svelte'
  import SessionProgress from '@/components/SessionProgress.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import WordTry from '@/components/WordTry.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { StatisticsApi } from '@/lib/api/statistics'
  import {
    CONTINUE_DAYS,
    nextSteps,
    type NextStep,
  } from '@/lib/flashcard/next-steps'
  import { advance } from '@/lib/flashcard/offline-cards'
  import { isOutdated } from '@/lib/flashcard/outdated'
  import {
    afterPractice,
    afterQuestion,
    countPracticeSteps,
    PRACTICE_STYLE_LABELS,
    PRACTICE_STYLES,
    type PracticeStyle,
  } from '@/lib/flashcard/practice'
  import type { Skill } from '@/lib/flashcard/directions'
  import { announceExcluded, announceIncluded } from '@/lib/flashcard/exclusion'
  import { buildUndo } from '@/lib/flashcard/review'
  import { skillsTurnedOn } from '@/lib/flashcard/skills'
  import {
    addWellKnown,
    afterExclude,
    afterFailedSave,
    afterGuess,
    afterLook,
    afterMatch,
    afterRating,
    afterSave,
    afterSkip,
    afterTry,
    countSteps,
    createSession,
    type Session,
    type SessionStep,
  } from '@/lib/flashcard/session'
  import {
    loadDue,
    loadPractice,
    sessionMinutes,
    type LoadedSession,
  } from '@/lib/flashcard/load-session'
  import {
    countHsk,
    countTags,
    parsePlan,
    planPath,
    type SessionPlan,
  } from '@/lib/flashcard/session-plan'
  import { MINUTES_FOR_WELL_KNOWN } from '@/lib/flashcard/well-known'
  import { SESSION_MINUTES } from '@/lib/settings/user-settings'
  import { openMixUps } from '@/lib/mix-ups/mix-ups'
  import { loadKnownCharacters } from '@/stores/known-characters'
  import { mixUps } from '@/stores/mix-ups'
  import { syncTraining } from '@/stores/training'
  import { updateUserSettings, userSettings } from '@/stores/user-settings'
  import { patiently } from '@/lib/patience'
  import { createLatest } from '@/lib/search/search-state'
  import { takeFocus } from '@/lib/focus'
  import { hotkey, shortcutKey } from '@/lib/shortcuts'
  import { toaster } from '@/components/Toaster.svelte'
  import { setVoicePlace } from '@/lib/speech/place'
  import { prepareReading, readAloud, type Reading } from '@/lib/speech/tts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { goRoute, leaveTo } from '@/routes'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { ProgressDto } from '@/server/api/statistics/statistics.schema'
  import CircleCheckBig from '@lucide/svelte/icons/circle-check-big'
  import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import Undo2 from '@lucide/svelte/icons/undo-2'
  import { replace, router } from 'svelte-spa-router'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  type Ratings = Parameters<typeof FlashcardsApi.review>[1]

  /** Which words to ask, and whether it counts. */
  let plan = $state.raw<SessionPlan>(parsePlan(router.querystring))
  /** Tied to a step, because a failed save can put another one in its place. */
  let revealedStepId = $state<number | null>(null)
  let isLoading = $state<boolean>(false)
  let isUndoing = $state<boolean>(false)
  let isExcluding = $state<boolean>(false)
  /** Repeats what could not be loaded. */
  let retry = $state.raw<(() => void) | null>(null)
  let session = $state.raw<Session>(createSession([]))
  /** Chosen for this session only, instead of the length in the settings. */
  let chosenMinutes = $state<number | null>(null)
  let loadedDays = $state<number>(0)
  let loadedAt = new Date()
  let left = $state.raw<Omit<LoadedSession, 'session'>>({
    waiting: 0,
    newWords: 0,
    dueOverall: 0,
    toPractice: 0,
  })
  /** Words of earlier rounds of this practice, for the next round to skip. */
  const practiced = new Set<number>()
  /** Loaded only once the end screen is complete, which never waits for it. */
  let progress = $state.raw<ProgressDto.Output['progress']>(null)
  /** Everything due, as last loaded, to choose words from. */
  let dueCards = $state.raw<FlashcardDto.Output.Get[]>([])
  let isChoosingWords = $state<boolean>(false)
  let isShowingHelp = $state<boolean>(false)
  /** The session before the last step, to return to. */
  let previous = $state.raw<{
    session: Session
    /** What to take back on the server; empty after a first look and until it is saved. */
    answers: Parameters<typeof FlashcardsApi.undoReview>[1]
    /** Instead of these, an answer that waits for the connection. */
    waiting?: Ratings
    /** The skills to turn on again if the step excluded the word. */
    skills?: Skill[]
    /** The message that also offers to undo it. */
    toastId?: string
  } | null>(null)
  /** Answers are saved one after the other while the user goes on. */
  let saving: Promise<void> = Promise.resolve()
  /** The user can change the plan while a session is loading. */
  const latest = createLatest()
  let isGone = false
  /** The last answer waits for the connection, which was said once. */
  let isCutOff = false
  $effect(() => () => {
    isGone = true
    latest.start()
  })

  const currentStep = $derived(session.steps.at(0))
  setVoicePlace('review')
  /** This card and the next ones, so that nobody waits for a sound. */
  const soonHeard = $derived(
    session.steps.slice(0, 3).map(({ item }): Reading => {
      const { charText, pinyinText } = item.flashcard.phrase
      return { text: charText, pinyin: pinyinText, place: 'review' }
    }),
  )
  $effect(() => void prepareReading(soonHeard))
  const isRevealed = $derived(
    revealedStepId === currentStep?.id || !!currentStep?.isGuessed,
  )
  const doneCount = $derived(session.done.length)
  const total = $derived(
    doneCount +
      (plan.isPractice ? countPracticeSteps : countSteps)(session.steps),
  )
  const minutes = $derived(chosenMinutes ?? sessionMinutes())
  const isBusy = $derived(isUndoing || isExcluding)
  const canUndo = $derived(!!previous && !isLoading && !isBusy)
  const end = $derived(
    nextSteps({
      ...left,
      wellKnown: left.wellKnown?.length ?? 0,
      mixUps: openMixUps(mixUps.value).length,
      hasFailed: !!retry,
      isPractice: !!plan.isPractice,
      isLearning: !!plan.isLearning,
      isLimited: !!plan.only || !!plan.isLearning,
      isEmpty: doneCount === 0,
      days: loadedDays,
    }),
  )

  /** Nothing is left, so there is room for new words. */
  const isAllDone = $derived(
    !isLoading &&
      !retry &&
      !plan.isPractice &&
      !left.hasNoWords &&
      !left.isOffline &&
      left.waiting === 0 &&
      left.dueOverall === 0,
  )

  const isEncouraging = $derived(
    userSettings.value.encouragement && !plan.isPractice,
  )
  const isPracticeLook = $derived(
    !!plan.isPractice && currentStep?.kind === 'look',
  )
  function reveal() {
    if (!currentStep) return
    revealedStepId = currentStep.id
    // a new word is heard at once; this is a tap, so Safari allows it
    const { charText, pinyinText } = currentStep.item.flashcard.phrase
    if (currentStep.kind === 'look')
      readAloud({ text: charText, pinyin: pinyinText, place: 'review' })
  }
  /** For steps that are not rated. */
  const buttons = $derived.by(() => {
    if (!currentStep || (!plan.isPractice && currentStep.kind !== 'look'))
      return null
    const askLater = {
      main: 'Ask me later',
      onMain: () => showNext(afterLook(session, false)),
    }
    if (isPracticeLook) return askLater
    if (plan.isPractice) {
      return isRevealed
        ? {
            main: 'I knew it',
            onMain: () => showNext(afterPractice(session, true)),
            second: 'Not yet',
            onSecond: () => showNext(afterPractice(session, false)),
          }
        : { main: 'Show answer', onMain: reveal }
    }
    return isRevealed
      ? askLater
      : {
          main: 'Show me',
          onMain: reveal,
          second: 'I know this',
          onSecond: () => showNext(afterLook(session, true)),
        }
  })

  // the questions here may be about pairs that were confused on another device
  syncTraining()

  /** Prompts due within the given days that do not fit in a session wait for the next. */
  async function startSession(days = 0) {
    const isCurrent = latest.start()
    isLoading = true
    retry = null
    previous = null
    if (doneCount > 0) chosenMinutes = null
    session = createSession([])
    await saving // what was just answered is no longer due
    await patiently(FlashcardsApi.sendUnsent())
    const next = plan.isPractice
      ? await loadPractice(plan, practiced)
      : await loadDue(plan, { days, minutes: chosenMinutes })
    if (!isCurrent()) return
    isLoading = false
    loadedAt = new Date()
    if (!next) {
      retry = () => startSession(days)
      return
    }
    session = next.session
    if (!next.isOffline && session.steps.some(({ item }) => item.isNewWord))
      loadKnownCharacters()
    left = next
    dueCards = next.dueCards ?? dueCards
    loadedDays = days
  }

  /** Asks the same words in another way. */
  async function changeStyle(practiceStyle: PracticeStyle) {
    if (practiceStyle === userSettings.value.practiceStyle || !left.restyle)
      return
    const isCurrent = latest.start()
    updateUserSettings({ practiceStyle })
    const next = await left.restyle(practiceStyle)
    if (!isCurrent()) return
    if (!next) {
      retry = () => startSession()
      session = createSession([])
      return
    }
    left = { ...left, toPractice: next.toPractice }
    session = next.session
  }

  /** Uses what is loaded already. The card on the screen stays if it is still the first. */
  function changeLength(minutes: number) {
    if (isBusy || !left.resize) return
    const next = left.resize(minutes)
    const [first, ...rest] = next.session.steps
    const isSame =
      first?.item.flashcard.id === currentStep?.item.flashcard.id &&
      first?.item.skill === currentStep?.item.skill
    chosenMinutes = minutes
    left = { ...left, waiting: next.waiting, newWords: next.newWords }
    session =
      isSame && currentStep
        ? { ...next.session, steps: [currentStep, ...rest] }
        : next.session
    if (session.steps.some(({ item }) => item.isNewWord)) loadKnownCharacters()
  }

  /** Counts what is still due, without starting another session. */
  async function finishSession() {
    if (plan.isPractice) return
    const isCurrent = latest.start()
    isLoading = true
    retry = null
    progress = null
    await saving
    if (!isCurrent()) return
    // a card that could not be saved has come back
    const next = currentStep
      ? null
      : await loadDue(plan, {
          isOnlyCount: true,
          withWellKnown:
            minutes >= MINUTES_FOR_WELL_KNOWN &&
            !session.isExtended &&
            !plan.isLearning,
        })
    if (!isCurrent()) return
    isLoading = false
    if (currentStep) return
    if (!next) {
      retry = finishSession
      return
    }
    left = next
    dueCards = next.dueCards ?? dueCards
    loadedDays = 0
    if (!isEncouraging || next.isOffline) return
    const loaded = await StatisticsApi.getProgress()
    if (isCurrent()) progress = loaded
  }

  function changePlan(next: SessionPlan) {
    plan = next
    practiced.clear()
    isChoosingWords = false
    replace(planPath(next))
    startSession()
  }

  function keepPracticing() {
    for (const { step } of session.done) practiced.add(step.item.flashcard.id)
    startSession()
  }

  async function chooseWords() {
    isChoosingWords = true
    await saving
    const due = await FlashcardsApi.getScheduledFlashcards(0, {
      intervals: false,
    })
    if (due) dueCards = due.items
  }

  const NEXT_STEPS: Record<NextStep['kind'], () => void> = {
    retry: () => retry?.(),
    session: () => startSession(),
    'well-known': () => (session = addWellKnown(session, left.wellKnown ?? [])),
    ahead: () => startSession(CONTINUE_DAYS),
    all: () => changePlan({}),
    learn: () => changePlan({ ...plan, isLearning: true }),
    practice: () =>
      plan.isPractice ? keepPracticing() : changePlan({ isPractice: true }),
    untangle: () => goRoute('/mix-ups/untangle'),
    mixed: () => goRoute('/practice'),
    library: () => goRoute('/library'),
    search: () => goRoute('/search'),
  }

  startSession()

  function showNext(next: Session) {
    previous = { session, answers: [] }
    session = next
    revealedStepId = null
  }

  /** For one step, because another one can be shown already when the user leaves it. */
  const submitFor =
    (step: SessionStep) => (ratings: Ratings, isLeaving?: boolean) => {
      if (isLeaving) {
        FlashcardsApi.review(step.item.flashcard.id, ratings)
        return
      }
      if (isBusy) return
      const selected = Object.fromEntries(
        ratings.map(({ direction, rating }) => [direction, rating]),
      )
      showNext(afterRating(session, selected))
      // kept on the device at once, in case the app is closed while earlier ones are sent
      const answer = FlashcardsApi.review(step.item.flashcard.id, ratings)
      saving = saving.then(async () => applySaved(step, ratings, await answer))
      if (!currentStep) finishSession()
    }

  function skipRepeat() {
    if (isBusy) return
    showNext(afterSkip(session))
    if (!currentStep) finishSession()
  }

  /** Saved before the next card is shown, so that the word stays if it fails. */
  async function excludeWord({ id, item: { flashcard } }: SessionStep) {
    if (isBusy) return
    isExcluding = true
    await saving
    // a repetition disappears if its answer turns out to be saved elsewhere
    const isStillShown = () => !isGone && currentStep?.id === id
    const saved = isStillShown()
      ? await FlashcardsApi.setSkills(flashcard.id, []).catch(() => null)
      : null
    isExcluding = false
    if (!saved || !isStillShown()) return
    showNext(afterExclude(session))
    const skills = skillsTurnedOn(flashcard.directions)
    const toastId = announceExcluded(flashcard.phrase.charText, () => {
      if (!isGone && canUndo && previous === excluded) handleUndo()
      else includeAgain(flashcard, skills)
    })
    const excluded = { ...previous!, skills, toastId }
    previous = excluded
    if (!currentStep) finishSession()
  }

  /** Once the user has gone on, the word waits for another session. */
  async function includeAgain(
    { id, phrase }: FlashcardDto.Output.Get,
    skills: Skill[],
  ) {
    if (await FlashcardsApi.setSkills(id, skills))
      announceIncluded(phrase.charText)
  }

  async function takeBack({
    session,
    answers,
    waiting,
    skills,
  }: NonNullable<typeof previous>) {
    const { flashcard } = session.steps[0].item
    const { id } = flashcard
    if (waiting) {
      if (FlashcardsApi.takeBackWaiting(flashcard, waiting)) return 'undone'
      toaster.info({ title: 'This answer is saved already.' })
      return 'conflict'
    }
    if (skills) {
      const saved = await FlashcardsApi.setSkills(id, skills).catch(() => null)
      return saved ? 'undone' : 'failed'
    }
    return answers.length ? FlashcardsApi.undoReview(id, answers) : 'undone'
  }

  function applySaved(
    step: SessionStep,
    ratings: Ratings,
    { status, flashcard }: Awaited<ReturnType<typeof FlashcardsApi.review>>,
  ) {
    if (isGone) return
    const isWaiting = status === 'waiting'
    const card = isWaiting
      ? advance(step.item.flashcard, ratings, new Date())
      : flashcard
    if (isWaiting && !left.isOffline && !isCutOff)
      toaster.info({
        id: 'offline',
        title: 'No connection',
        description: 'Go on: your answers are sent later.',
      })
    isCutOff = isWaiting
    const update = (old: Session) =>
      status === 'failed'
        ? afterFailedSave(old, step)
        : afterSave(old, step.id, card)

    const wasFinished = !currentStep
    session = update(session)
    // the only step left was a repetition that is no longer needed
    if (!wasFinished && !currentStep) finishSession()
    if (!previous) return
    const isLastAnswer = previous.session.steps[0].id === step.id
    // Saved earlier, on another device or not at all: nothing certain to return to.
    if (isLastAnswer && status !== 'saved' && !isWaiting) previous = null
    else {
      previous = {
        session: update(previous.session),
        waiting: isLastAnswer && isWaiting ? ratings : previous.waiting,
        answers:
          isLastAnswer && flashcard
            ? buildUndo(ratings, flashcard)
            : previous.answers,
      }
    }
  }

  async function handleUndo() {
    if (!canUndo) return
    isUndoing = true
    await saving
    const status = previous ? await takeBack(previous) : 'undone'
    isUndoing = false
    if (status === 'failed' || !previous) return
    if (previous.toastId) toaster.dismiss(previous.toastId)
    if (status === 'undone') {
      session = previous.session
      revealedStepId = null
      retry = null
    }
    previous = null
  }

  /** The app can stay open for days; what it shows then is no longer true. */
  function handleReturn() {
    if (document.visibilityState !== 'visible' || isLoading) return
    if (retry) retry()
    else if (
      !plan.isPractice &&
      !isChoosingWords &&
      (!currentStep || doneCount === 0) &&
      (isOutdated(loadedAt) || (left.isOffline && navigator.onLine))
    )
      startSession()
  }

  function toggleConfirm() {
    updateUserSettings({ confirmRatings: !userSettings.value.confirmRatings })
  }

  function handleKey(event: KeyboardEvent) {
    const key = shortcutKey(event)?.toLowerCase()
    if (key === 's' && currentStep?.isRepeat && !buttons) skipRepeat()
  }
</script>

<!-- in the space above the buttons that the answer does not need yet -->
{#snippet aboutSession()}
  {#if left.isBack && isEncouraging && doneCount === 0}
    <p class="animate-rise-in px-4 text-center text-sm">
      Welcome back! One session is enough for today.
    </p>
  {/if}
  {#if left.isOffline && doneCount === 0}
    <p class="animate-rise-in px-4 text-center text-sm text-amber-300">
      No connection. Your answers are sent later.
    </p>
  {/if}
  {#if (plan.only || plan.isLearning) && !plan.isPractice}
    <div class="flex max-w-full items-center justify-center gap-1 px-2 text-sm">
      <p class="min-w-0 truncate opacity-70">
        Only: {[
          plan.isLearning && 'new words',
          plan.only && (plan.names?.join(', ') || 'chosen words'),
        ]
          .filter(Boolean)
          .join(', ')}
      </p>
      <button
        type="button"
        class="h-11 shrink-0 px-2 text-primary-400"
        onclick={() => changePlan({})}
      >
        All words
      </button>
    </div>
  {/if}
  {#if !plan.isPractice && left.resize && doneCount === 0 && !previous}
    <div
      class="animate-rise-in w-full max-w-lg px-1 py-2"
      role="group"
      aria-labelledby="session-length"
    >
      <p id="session-length" class="mb-1.5 text-center text-sm">
        Length of this session
      </p>
      <SearchModeSwitch
        isWide
        value={String(minutes)}
        options={SESSION_MINUTES.map((minutes) => ({
          value: String(minutes),
          label: `${minutes} min`,
        }))}
        onChange={(value) => changeLength(Number(value))}
      />
    </div>
  {/if}
{/snippet}

<svelte:window onkeydown={handleKey} ononline={handleReturn} />
<svelte:document onvisibilitychange={handleReturn} />

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden flex flex-col h-full',
    className,
  ]}
  {...rest}
>
  <TrainingHeader
    done={doneCount}
    {total}
    leaveLabel="Leave the session"
    onLeave={() => leaveTo('/library')}
  >
    {#if currentStep || doneCount > 0 || previous}
      <!-- a choice for the start; later it would only be in the way -->
      {#if doneCount === 0 && !plan.isPractice && !plan.only && !plan.isLearning && (countHsk(dueCards, true).length || countTags(dueCards).length || dueCards.some(({ lists }) => lists.length))}
        <button
          type="button"
          class="btn-icon size-11 shrink-0 hover:preset-tonal rounded-full"
          aria-label="Review only some words"
          title="Review only some words"
          onclick={chooseWords}
        >
          <SlidersHorizontal class="size-5" />
        </button>
      {/if}
      {#if currentStep && !plan.isPractice}
        <button
          type="button"
          class={[
            'btn-icon size-11 shrink-0 rounded-full transition-colors',
            userSettings.value.confirmRatings
              ? 'preset-tonal-primary'
              : 'opacity-60 hover:preset-tonal',
          ]}
          aria-label="Confirm ratings with a button"
          aria-pressed={userSettings.value.confirmRatings}
          {...hotkey('C', 'Confirm ratings with a button')}
          onclick={toggleConfirm}
        >
          <CircleCheckBig class="size-5" />
        </button>
      {/if}
      <button
        type="button"
        class="btn-icon size-11 shrink-0 rounded-full hover:preset-tonal"
        aria-label="Help"
        {...hotkey('?', 'Help and keyboard shortcuts')}
        onclick={() => (isShowingHelp = true)}
      >
        <CircleQuestionMark class="size-5" />
      </button>
      <button
        type="button"
        class="btn-icon size-11 shrink-0 hover:preset-tonal rounded-full"
        aria-label="Undo last answer"
        {...hotkey('Z', 'Undo last answer')}
        disabled={!canUndo}
        onclick={handleUndo}
      >
        <Undo2 class="size-5" />
      </button>
    {/if}
  </TrainingHeader>

  <!-- a choice for the start, as the length of a review -->
  {#if plan.isPractice && currentStep && !isLoading && left.restyle && doneCount === 0 && !previous}
    <div class="mx-auto w-full max-w-lg shrink-0 px-3 pb-2">
      <SearchModeSwitch
        isWide
        value={userSettings.value.practiceStyle}
        options={PRACTICE_STYLES.map((value) => ({
          value,
          label: PRACTICE_STYLE_LABELS[value],
        }))}
        onChange={changeStyle}
      />
    </div>
  {/if}

  {#if currentStep && !isLoading}
    {#key currentStep.id}
      {#if currentStep.kind === 'guess' && currentStep.guess}
        <WordTry
          item={currentStep.item}
          question={currentStep.guess}
          isGuess
          isDisabled={isBusy}
          onNext={() => showNext(afterGuess(session))}
          onKnown={() => showNext(afterLook(session, true))}
        />
      {:else if currentStep.kind === 'match' && currentStep.matches}
        <MatchPairs
          items={currentStep.matches}
          onNext={() => showNext(afterMatch(session))}
        />
      {:else if currentStep.kind === 'try' && currentStep.tries?.[0]}
        <WordTry
          item={currentStep.item}
          question={currentStep.tries[0]}
          isPractice={plan.isPractice}
          isDisabled={isBusy}
          onNext={(isRight) =>
            showNext(
              (plan.isPractice ? afterQuestion : afterTry)(session, isRight),
            )}
        />
      {:else}
        <ReviewStep
          step={currentStep}
          label={`Card ${doneCount + 1} of ${total}`}
          isPractice={plan.isPractice}
          isRevealed={isRevealed || isPracticeLook}
          {isBusy}
          {buttons}
          onReveal={reveal}
          onSkip={skipRepeat}
          onExclude={() => excludeWord(currentStep)}
          onSubmitRating={submitFor(currentStep)}
          about={aboutSession}
        />
      {/if}
    {/key}
  {:else}
    <div
      class="relative flex min-h-0 grow flex-col overflow-y-auto p-4 outline-none"
      role="group"
      aria-label="End of the session"
      tabindex="-1"
      {@attach (element) => {
        if (doneCount > 0) takeFocus(element)
      }}
    >
      {#if isLoading}
        <LoadingBar />
      {/if}
      <!-- the same space above and below, so that what comes later moves no button -->
      <div class="flex-1"></div>
      <div class="flex w-full flex-col items-center gap-4">
        {#if doneCount > 0}
          <SessionSummary
            {session}
            isPractice={plan.isPractice}
            {isEncouraging}
          />
        {/if}
        {#if !isLoading}
          <p class="text-center text-sm opacity-70" role="status">
            {end.text}
          </p>
          {#each end.steps as { kind, label } (kind)}
            <button
              type="button"
              class={[
                'btn h-11 rounded-full px-6',
                kind === end.main
                  ? 'preset-filled-primary-500'
                  : 'preset-tonal',
              ]}
              onclick={NEXT_STEPS[kind]}
            >
              {label}
            </button>
          {/each}
        {/if}
      </div>
      <div class="flex-1">
        <div aria-live="polite">
          {#if progress && doneCount > 0 && !isLoading}
            <SessionProgress {progress} {session} />
          {/if}
        </div>
        {#if isAllDone}
          <div class="pt-6">
            <Suggestions count={1} onLearn={() => startSession()} />
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>

{#if isShowingHelp}
  <ReviewHelp onClose={() => (isShowingHelp = false)} />
{/if}

{#if isChoosingWords}
  <ReviewFilterDialog
    cards={dueCards}
    onChoose={(only, names) => changePlan({ only, names })}
    onClose={() => (isChoosingWords = false)}
  />
{/if}
