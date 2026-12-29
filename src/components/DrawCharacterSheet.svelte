<!-- Finds a character that the user sees somewhere but cannot type: AI reads a drawing of it. -->
<script lang="ts">
  import type { Stroke } from '@/lib/drawing/strokes'
  import { askDrawing, drawingKey, drawingState } from '@/stores/drawings'
  import Eraser from '@lucide/svelte/icons/eraser'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import Undo2 from '@lucide/svelte/icons/undo-2'
  import AiProblem from './AiProblem.svelte'
  import BottomSheet from './BottomSheet.svelte'
  import DrawingPad from './DrawingPad.svelte'

  interface Props {
    /** The search text so far, which a chosen character is added to. */
    text: string
    onChoose: (char: string) => void
    onClose: () => void
  }
  let { text, onChoose, onClose }: Props = $props()

  let strokes = $state.raw<readonly Stroke[]>([])
  /** The drawing that was asked about last. Its answer stays while the user draws on. */
  let askedKey = $state<string>('')

  const key = $derived(drawingKey(strokes))
  const current = $derived(drawingState(key))
  const status = $derived(current ?? drawingState(askedKey))
  const canAsk = $derived(
    strokes.length > 0 && !status?.isLoading && !current?.answer,
  )

  function ask() {
    askedKey = key
    askDrawing(strokes)
  }
  function clear() {
    strokes = []
    askedKey = ''
  }
  function choose(char: string) {
    clear()
    onChoose(char)
  }
</script>

<BottomSheet title="Draw a character" {onClose}>
  <!-- always as high as the characters, so that the pad does not move -->
  <div class="mb-3 flex h-30 items-center justify-center">
    {#if status?.isLoading}
      <p class="text-sm opacity-70" role="status">Reading the drawing…</p>
    {:else if status?.needsKey || status?.error}
      <AiProblem {status} onLeave={onClose} class="w-full" />
    {:else if status?.answer?.length}
      <div class="animate-rise-in grid w-full grid-cols-5 gap-1">
        {#each status.answer as { char, pinyin } (char)}
          <button
            type="button"
            class="flex h-14 min-w-0 flex-col items-center justify-center rounded-lg preset-tonal"
            aria-label={[char, pinyin].filter(Boolean).join(' ')}
            onclick={() => choose(char)}
          >
            <span class="text-2xl leading-8" lang="zh-CN">{char}</span>
            <span class="max-w-full truncate text-xs">{pinyin}</span>
          </button>
        {/each}
      </div>
    {:else if status?.answer}
      <p class="text-center text-sm" role="status">
        No character recognized. Try drawing it larger or more clearly.
      </p>
    {:else}
      <p class="text-center text-sm opacity-70">
        {#if text}
          “<span lang="zh-CN">{text}</span>” is in the search. Draw the next
          character, or tap Done.
        {:else}
          Draw what you see, in any stroke order.
        {/if}
      </p>
    {/if}
  </div>
  <DrawingPad
    {strokes}
    onStroke={(stroke) => (strokes = [...strokes, stroke])}
    class="mx-auto w-full max-w-[50svh]"
  />
  {#snippet footer()}
    <button
      type="button"
      class="btn-icon size-11 transition-opacity disabled:opacity-30"
      aria-label="Undo last stroke"
      disabled={!strokes.length}
      onclick={() => (strokes = strokes.slice(0, -1))}
    >
      <Undo2 class="size-5" />
    </button>
    <button
      type="button"
      class="btn-icon size-11 transition-opacity disabled:opacity-30"
      aria-label="Clear drawing"
      disabled={!strokes.length}
      onclick={clear}
    >
      <Eraser class="size-5" />
    </button>
    <button
      type="button"
      class="btn h-11 min-w-0 flex-1 preset-filled-primary-500 px-2"
      disabled={!canAsk}
      onclick={ask}
    >
      <Sparkles class="size-4" />
      Ask AI
    </button>
    <button type="button" class="btn preset-tonal h-11 px-4" onclick={onClose}>
      Done
    </button>
  {/snippet}
</BottomSheet>
