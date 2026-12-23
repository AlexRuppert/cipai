<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import NewWordControl from '@/components/NewWordControl.svelte'
  import ReviewCard from '@/components/ReviewCard.svelte'
  import ReviewControl from '@/components/ReviewControl.svelte'
  import SessionSummary from '@/components/SessionSummary.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { buildSession, promptsPerSession } from '@/lib/flashcard/review'
  import {
    afterFailedSave,
    afterLook,
    afterRating,
    afterSave,
    countSteps,
    createSession,
    type Session,
    type SessionStep,
  } from '@/lib/flashcard/session'
  import { shortcutKey } from '@/lib/shortcuts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { goRoute } from '@/routes'
  import { loadUserSettings, userSettings } from '@/stores/user-settings'
  import { Undo2, X } from '@lucide/svelte'
  import { Progress } from '@skeletonlabs/skeleton-svelte'
  import { addDays } from 'date-fns'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  type Ratings = Parameters<typeof FlashcardsApi.review>[1]

  /** How far ahead the user may continue once everything due is done. */
  const CONTINUE_DAYS = 2

  /** Tied to a step, because a failed save can put another one in its place. */
  let revealedStepId = $state<number | null>(null)
  let isLoading = $state<boolean>(false)
  let isUndoing = $state<boolean>(false)
  /** Repeats what could not be loaded. */
  let retry = $state.raw<(() => void) | null>(null)
  let session = $state.raw<Session>(createSession([]))
  let loadedDays = $state<number>(0)
  let waiting = $state<number>(0)
  /** The session before the last step, to return to. */
  let previous = $state.raw<{
    session: Session
    /** What to take back on the server; empty after a first look. */
    answers: Parameters<typeof FlashcardsApi.undoReview>[1]
  } | null>(null)
  /** Answers are saved one after the other while the user goes on. */
  let saving: Promise<void> = Promise.resolve()

  const currentStep = $derived(session.steps.at(0))
  const isRevealed = $derived(revealedStepId === currentStep?.id)
  const doneCount = $derived(session.done.length)
  const total = $derived(doneCount + countSteps(session.steps))
  const canUndo = $derived(!!previous && !isLoading && !isUndoing)

  /** Prompts due within the given days that do not fit in a session wait for the next. */
  async function startSession(days: number) {
    previous = null
    session = createSession([])
    const limit = () => promptsPerSession(userSettings.value.sessionMinutes)
    const next = await load(days, limit, () => startSession(days))
    if (next) session = createSession(next.items)
  }

  /** Counts what is still due, without starting another session. */
  async function finishSession() {
    isLoading = true
    await saving
    // a card that could not be saved has come back
    if (currentStep) isLoading = false
    else await load(0, () => 0, finishSession)
  }

  async function load(
    days: number,
    getLimit: () => number,
    onRetry: () => void,
  ) {
    isLoading = true
    retry = null
    const [flashcards] = await Promise.all([
      FlashcardsApi.getScheduledFlashcards(days),
      loadUserSettings(),
    ])
    isLoading = false
    if (!flashcards) {
      retry = onRetry
      return null
    }
    const dueUntil = addDays(new Date(), days)
    const next = buildSession(flashcards.items, dueUntil, getLimit())
    waiting = next.waiting
    loadedDays = days
    return next
  }

  startSession(0)

  function showNext(
    next: Session,
    answers: NonNullable<typeof previous>['answers'] = [],
  ) {
    previous = { session, answers }
    session = next
    revealedStepId = null
  }

  function handleSubmitRating(ratings: Ratings) {
    const step = currentStep
    if (!step || isUndoing) return
    const selected = Object.fromEntries(
      ratings.map(({ direction, rating }) => [direction, rating]),
    )
    showNext(
      afterRating(session, selected),
      ratings.map(({ direction, reps }) => ({ direction, reps: reps + 1 })),
    )
    saving = saving.then(() => save(step, ratings))
    if (!currentStep) finishSession()
  }

  async function save(step: SessionStep, ratings: Ratings) {
    const { status, flashcard } = await FlashcardsApi.review(
      step.item.flashcard.id,
      ratings,
    ).catch(() => ({ status: 'failed' as const, flashcard: null }))
    const update = (old: Session) =>
      status === 'failed'
        ? afterFailedSave(old, step)
        : afterSave(old, step.id, flashcard)

    const wasFinished = !currentStep
    session = update(session)
    // the only step left was a repetition that is no longer needed
    if (!wasFinished && !currentStep) finishSession()
    if (!previous) return
    const isLastAnswer = previous.session.steps[0].id === step.id
    // Saved earlier, on another device or not at all: nothing certain to return to.
    if (isLastAnswer && status !== 'saved') previous = null
    else previous = { ...previous, session: update(previous.session) }
  }

  async function handleUndo() {
    if (!canUndo) return
    isUndoing = true
    await saving
    const status = previous?.answers.length
      ? await FlashcardsApi.undoReview(
          previous.session.steps[0].item.flashcard.id,
          previous.answers,
        )
      : 'undone'
    isUndoing = false
    if (status === 'failed' || !previous) return
    if (status === 'undone') {
      session = previous.session
      revealedStepId = null
      retry = null
    }
    previous = null
  }

  function handleKey(event: KeyboardEvent) {
    if (shortcutKey(event)?.toLowerCase() === 'z') handleUndo()
  }
</script>

<svelte:window onkeydown={handleKey} />

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden flex flex-col h-full',
    className,
  ]}
  {...rest}
>
  {#if currentStep || doneCount > 0}
    <div class="flex items-center gap-2 p-2">
      <button
        type="button"
        class="btn-icon size-10 shrink-0 hover:preset-tonal rounded-full"
        aria-label="Leave the session"
        onclick={() => goRoute('/library')}
      >
        <X class="size-5" />
      </button>
      <Progress value={total > 0 ? (doneCount / total) * 100 : 0} max={100}>
        <Progress.Track class="bg-secondary-50-950">
          <Progress.Range class="bg-secondary-500" />
        </Progress.Track>
      </Progress>
      <p class="text-sm opacity-70 whitespace-nowrap tabular-nums">
        {doneCount}/{total}
      </p>
      <button
        type="button"
        class="btn-icon size-10 shrink-0 hover:preset-tonal rounded-full"
        aria-label="Undo last answer"
        title="Undo last answer"
        disabled={!canUndo}
        onclick={handleUndo}
      >
        <Undo2 class="size-5" />
      </button>
    </div>
  {/if}

  {#if currentStep && !isLoading}
    <!-- on large screens the buttons stay near the card -->
    <div class="flex min-h-0 grow flex-col sm:max-h-160">
      {#key currentStep.id}
        <div class="flex min-h-0 grow flex-col overflow-y-auto p-2">
          <ReviewCard
            item={currentStep.item}
            isIntroduction={currentStep.kind === 'look'}
            {isRevealed}
            onReveal={() => (revealedStepId = currentStep.id)}
          />
        </div>
        <!-- as high as two ratings, so that the main button never moves -->
        <div
          class="mx-auto flex min-h-54 w-full max-w-sm shrink-0 flex-col items-center justify-end gap-3 px-2 pt-2 pb-[calc(--spacing(5)+env(safe-area-inset-bottom))]"
        >
          {#if currentStep.kind === 'look'}
            <NewWordControl
              {isRevealed}
              isDisabled={isUndoing}
              onReveal={() => (revealedStepId = currentStep.id)}
              onDone={(isKnown) => showNext(afterLook(session, isKnown))}
            />
          {:else}
            <ReviewControl
              directions={currentStep.item.directions}
              {isRevealed}
              isDisabled={isUndoing || currentStep.waitsFor !== undefined}
              onReveal={() => (revealedStepId = currentStep.id)}
              onSubmitRating={handleSubmitRating}
            />
          {/if}
        </div>
      {/key}
    </div>
  {:else}
    <div class="relative flex min-h-0 grow flex-col overflow-y-auto p-4">
      {#if isLoading}
        <LoadingBar />
      {/if}
      <div class="m-auto flex w-full flex-col items-center gap-4">
        {#if doneCount > 0}
          <SessionSummary {session} />
        {/if}
        {#if !isLoading}
          {@render nextSteps()}
        {/if}
      </div>
    </div>
  {/if}
</div>

{#snippet action(label: string, isMain: boolean, onclick: () => void)}
  <button
    type="button"
    class={[
      'btn h-11 rounded-full px-6',
      isMain ? 'preset-filled-primary-500' : 'preset-tonal',
    ]}
    {onclick}
  >
    {label}
  </button>
{/snippet}

{#snippet nextSteps()}
  <p class="text-center text-sm opacity-70">
    {#if retry}
      What is due could not be loaded.
    {:else if waiting > 0}
      Still due: {waiting}
    {:else if loadedDays === 0}
      Nothing is due now.
    {:else}
      Nothing is due in the next {loadedDays} days.
    {/if}
  </p>
  {#if retry}
    {@render action('Try again', true, retry)}
  {:else if waiting > 0}
    {@render action('Start another session', true, () => startSession(0))}
  {:else if loadedDays === 0}
    {@render action(`Continue with the next ${CONTINUE_DAYS} days`, false, () =>
      startSession(CONTINUE_DAYS),
    )}
  {/if}
  {@render action('Back to Library', !retry && waiting === 0, () =>
    goRoute('/library'),
  )}
{/snippet}
