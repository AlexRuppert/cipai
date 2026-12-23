<script lang="ts">
  import ReviewCard from '@/components/ReviewCard.svelte'
  import ReviewControl from '@/components/ReviewControl.svelte'
  import Spinner from '@/components/Spinner.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { buildSession, promptsPerSession } from '@/lib/flashcard/review'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { goRoute } from '@/routes'
  import { Undo2 } from '@lucide/svelte'
  import { Progress } from '@skeletonlabs/skeleton-svelte'
  import { addDays } from 'date-fns'
  import NewWordControl from '@/components/NewWordControl.svelte'
  import {
    afterLook,
    afterRating,
    countSteps,
    createSteps,
    type SessionStep,
  } from '@/lib/flashcard/session'
  import { loadUserSettings, userSettings } from '@/stores/user-settings'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  /** How far ahead the user may continue once everything due is done. */
  const CONTINUE_DAYS = 2

  let isRevealed = $state<boolean>(false)
  let isLoading = $state<boolean>(false)
  let isSaving = $state<boolean>(false)
  let doneCount = $state<number>(0)
  /** The current step and those after it. */
  let steps = $state.raw<SessionStep[]>([])
  let loadedDays = $state<number>(0)
  let waiting = $state<number>(0)
  /** The session before the last step, to return to. */
  let previous = $state.raw<{
    steps: SessionStep[]
    doneCount: number
    /** What to take back on the server; empty after a first look. */
    answers: Parameters<typeof FlashcardsApi.undoReview>[1]
  } | null>(null)

  const total = $derived(doneCount + countSteps(steps))
  const currentStep = $derived(steps.at(0))
  const progressValue = $derived(total > 0 ? (doneCount / total) * 100 : 0)

  /** Prompts due within the given days that do not fit in a session wait for the next. */
  async function startSession(days: number) {
    previous = null
    await load(days, () => promptsPerSession(userSettings.value.sessionMinutes))
  }

  /** Counts what is due without starting another session. */
  async function finishSession() {
    await load(0, () => 0)
  }

  async function load(days: number, getLimit: () => number) {
    isLoading = true
    const [flashcards] = await Promise.all([
      FlashcardsApi.getScheduledFlashcards(days),
      loadUserSettings(),
    ])
    const dueUntil = addDays(new Date(), days)
    const session = buildSession(flashcards?.items ?? [], dueUntil, getLimit())
    steps = createSteps(session.items)
    waiting = session.waiting
    doneCount = 0
    isRevealed = false
    loadedDays = days
    isLoading = false
  }

  startSession(0)

  async function handleSubmitRating(
    ratings: Parameters<typeof FlashcardsApi.review>[1],
  ) {
    if (!currentStep || isSaving) return

    isSaving = true
    const { status, flashcard } = await FlashcardsApi.review(
      currentStep.item.flashcard.id,
      ratings,
    )
    isSaving = false
    // Stay on the card, so that the same ratings can be sent again.
    if (status === 'failed') return

    showNext(
      afterRating(steps, ratings, flashcard),
      ratings.map(({ direction, reps }) => ({ direction, reps: reps + 1 })),
    )
    // Saved earlier or on another device, so there is nothing certain to return to.
    if (status === 'conflict') previous = null
    if (!currentStep) await finishSession()
  }

  async function handleUndo() {
    const target = previous
    const flashcard = target?.steps.at(0)?.item.flashcard
    if (!target || !flashcard || isSaving) return

    if (target.answers.length) {
      isSaving = true
      const status = await FlashcardsApi.undoReview(
        flashcard.id,
        target.answers,
      )
      isSaving = false
      if (status === 'failed') return
      if (status === 'conflict') {
        previous = null
        return
      }
    }
    previous = null
    steps = target.steps
    doneCount = target.doneCount
    isRevealed = false
  }

  function showNext(
    nextSteps: SessionStep[],
    answers: NonNullable<typeof previous>['answers'] = [],
  ) {
    previous = { steps, doneCount, answers }
    isRevealed = false
    doneCount += 1
    steps = nextSteps
  }
</script>

{#snippet undoButton()}
  {#if previous}
    <button
      type="button"
      class="btn btn-sm hover:preset-tonal rounded-full opacity-70"
      disabled={isSaving}
      onclick={handleUndo}
    >
      <Undo2 class="size-4" />
      Undo last answer
    </button>
  {/if}
{/snippet}

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden flex flex-col h-full',
    className,
  ]}
  {...rest}
>
  {#if currentStep}
    <div class="grid grid-cols-[auto_1fr_auto] items-center gap-4 p-3">
      <button
        type="button"
        class="btn btn-sm preset-filled-surface-200-800 rounded-full"
        onclick={() => goRoute('/library')}
      >
        Abort
      </button>
      <Progress value={progressValue} max={100}>
        <Progress.Track class="bg-secondary-50-950">
          <Progress.Range class="bg-secondary-500" />
        </Progress.Track>
      </Progress>
      <p class="text-sm opacity-70 whitespace-nowrap">
        {doneCount}/{total}
      </p>
    </div>
  {/if}
  <div class="flex flex-col gap-2 p-2 relative min-h-20 grow! h-full">
    {#if isLoading}
      <Spinner class="place-self-center absolute" sizeClass="size-24"></Spinner>
    {:else if currentStep}
      {#key currentStep}
        <ReviewCard item={currentStep.item} {isRevealed} footer={undoButton} />
      {/key}
    {:else}
      <div class="flex flex-col items-center justify-center gap-4 h-full">
        <p class="text-center text-sm opacity-50">
          {#if waiting > 0}
            Session finished. Still due: {waiting}
          {:else if loadedDays === 0}
            Nothing is due now.
          {:else}
            Nothing is due in the next {loadedDays} days.
          {/if}
        </p>
        {#if waiting > 0}
          <button
            type="button"
            class="btn preset-tonal rounded-full px-6"
            onclick={() => startSession(0)}
          >
            Start another session
          </button>
        {:else if loadedDays === 0}
          <button
            type="button"
            class="btn preset-tonal rounded-full px-6"
            onclick={() => startSession(CONTINUE_DAYS)}
          >
            Continue with the next {CONTINUE_DAYS} days
          </button>
        {/if}
        <button
          type="button"
          class="btn preset-filled-primary-500 hover:preset-tonal rounded-full px-6"
          onclick={() => goRoute('/library')}
        >
          Back to Library
        </button>
        {@render undoButton()}
      </div>
    {/if}
  </div>

  {#if currentStep && !isLoading}
    {#key currentStep}
      {#if currentStep.kind === 'look'}
        <NewWordControl
          {isRevealed}
          onReveal={() => (isRevealed = true)}
          onDone={(isKnown) => showNext(afterLook(steps, isKnown))}
        />
      {:else}
        <ReviewControl
          directions={currentStep.item.directions}
          {isRevealed}
          {isSaving}
          onRevealedStateChanged={(revealed) => (isRevealed = revealed)}
          onSubmitRating={handleSubmitRating}
        />
      {/if}
    {/key}
  {/if}
</div>
