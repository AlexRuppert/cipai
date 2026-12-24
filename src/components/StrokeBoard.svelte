<!-- Shows a character stroke by stroke, and lets the user trace it with a finger. -->
<script lang="ts">
  import { themeColor } from '@/lib/charts/theme'
  import {
    nextStroke,
    tracingDone,
    wrongStroke,
  } from '@/lib/dictionary/stroke-texts'
  import { count } from '@/lib/statistics/texts'
  import type { StrokesDto } from '@/server/api/dictionary/strokes/strokes.schema'
  import { PenLine, Play, RotateCcw, StepForward } from '@lucide/svelte'
  import type HanziWriter from 'hanzi-writer'
  import type { Snippet } from 'svelte'
  import type { Attachment } from 'svelte/attachments'
  import { prefersReducedMotion } from 'svelte/motion'

  /** Wrong tries at a stroke until it is shown. */
  const TRIES = 2

  interface Props {
    strokes: StrokesDto.Strokes
    /** A further button. */
    otherForm: Snippet
  }
  let { strokes, otherForm }: Props = $props()

  const total = $derived(strokes.strokes.length)
  // Without motion, each tap shows one more stroke instead.
  const isStill = prefersReducedMotion.current

  let writer = $state.raw<HanziWriter | null>(null)
  let isTracing = $state<boolean>(false)
  let step = $state<number>(0)
  let message = $state<string>('')
  let hasFailed = $state<boolean>(false)

  function watch() {
    isTracing = false
    message = count(total, 'stroke')
    if (!isStill) {
      writer?.animateCharacter()
      return
    }
    if (step === total) step = 0
    if (step === 0) {
      writer?.cancelQuiz()
      writer?.hideCharacter({ duration: 0 })
    }
    writer?.animateStroke(step)
    step += 1
    message = `Stroke ${step} of ${total}`
  }

  function trace() {
    isTracing = true
    step = 0
    message = nextStroke(0, total)
    writer?.quiz({
      onCorrectStroke: ({ strokeNum, strokesRemaining }) => {
        if (strokesRemaining > 0) message = nextStroke(strokeNum + 1, total)
      },
      onMistake: ({ isBackwards, mistakesOnStroke }) =>
        (message = wrongStroke(isBackwards, mistakesOnStroke >= TRIES)),
      onComplete: ({ totalMistakes }) =>
        (message = tracingDone(totalMistakes, total)),
    })
  }

  function draw(data: StrokesDto.Strokes): Attachment<HTMLElement> {
    return (element) => {
      let created: HanziWriter | undefined
      let isGone = false
      import('hanzi-writer').then(
        ({ default: Writer }) => {
          if (isGone) return
          created = Writer.create(element, data.char, {
            // otherwise the library asks a server of others
            charDataLoader: () => data,
            // not the measured size, because the popover grows while it opens
            width: element.clientWidth,
            height: element.clientHeight,
            padding: 8,
            showCharacter: false,
            strokeColor: themeColor('--color-surface-50'),
            outlineColor: themeColor('--color-surface-700'),
            highlightColor: themeColor('--color-primary-400'),
            drawingColor: themeColor('--color-primary-400'),
            drawingWidth: 36, // of 1024 for the whole character
            leniency: 1.2, // a finger is less exact than a pen
            delayBetweenStrokes: 200,
            strokeAnimationSpeed: isStill ? Infinity : 1.2,
            ...(isStill
              ? {
                  strokeFadeDuration: 0,
                  drawingFadeDuration: 0,
                  highlightOnComplete: false,
                  showHintAfterMisses: false,
                  markStrokeCorrectAfterMisses: TRIES,
                }
              : { showHintAfterMisses: TRIES }),
          })
          writer = created
          watch()
        },
        () => (hasFailed = true),
      )
      return () => {
        isGone = true
        created?.cancelQuiz()
        created?.pauseAnimation()
        element.replaceChildren()
      }
    }
  }
</script>

<div class="flex flex-col items-center gap-2 p-2">
  <div
    class={[
      'relative size-50 rounded-lg border border-surface-700 select-none',
      isTracing && 'touch-none cursor-crosshair',
    ]}
  >
    <svg
      class="pointer-events-none absolute inset-0 size-full stroke-surface-800"
      viewBox="0 0 100 100"
      stroke-dasharray="3 3"
      aria-hidden="true"
    >
      <path d="M50 0V100M0 50H100" />
    </svg>
    <div
      class="relative size-full"
      role="img"
      aria-label={`Strokes of ${strokes.char}`}
      {@attach draw(strokes)}
    ></div>
  </div>
  <p class="min-h-5 text-sm" role="status">
    {hasFailed ? 'The strokes could not be loaded.' : message}
  </p>
  <div class="flex flex-wrap justify-center gap-2">
    <button
      type="button"
      class="btn preset-tonal h-11 px-3"
      disabled={!writer}
      onclick={watch}
    >
      {#if !isStill}
        <Play class="size-4" /> Watch
      {:else if step === total}
        <RotateCcw class="size-4" /> Again
      {:else}
        <StepForward class="size-4" /> Next
      {/if}
    </button>
    <button
      type="button"
      class={[
        'btn h-11 px-3',
        isTracing ? 'preset-filled-primary-100-900' : 'preset-tonal',
      ]}
      aria-pressed={isTracing}
      disabled={!writer}
      onclick={trace}
    >
      <PenLine class="size-4" /> Trace
    </button>
    {@render otherForm()}
  </div>
</div>
