<!-- Starts and stops a recording. A ring around it follows the loudness of the voice. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import Mic from '@lucide/svelte/icons/mic'
  import Square from '@lucide/svelte/icons/square'

  interface Props {
    label: string
    isRecording: boolean
    isDisabled: boolean
    /** While another button is the main one. */
    isSecond?: boolean
    /** From 0 to 1. */
    loudness: number
    onclick: () => void
  }
  let {
    label,
    isRecording,
    isDisabled,
    isSecond = false,
    loudness,
    onclick,
  }: Props = $props()

  /** Voices are far below 1. */
  const size = $derived(1 + Math.min(0.35, Math.sqrt(loudness) * 0.7))
</script>

<button
  type="button"
  class={[
    'relative grid size-20 place-items-center rounded-full transition-colors duration-150 disabled:opacity-60 motion-reduce:transition-none',
    isRecording
      ? 'bg-error-600 text-white'
      : isSecond
        ? 'preset-tonal'
        : 'preset-filled-primary-500',
  ]}
  aria-label={label}
  {...hotkey('Space', label)}
  disabled={isDisabled}
  {onclick}
>
  {#if isRecording}
    <span
      class="absolute inset-0 rounded-full ring-2 ring-error-400 transition-transform duration-75 motion-reduce:transform-none! motion-reduce:transition-none"
      style:transform={`scale(${size})`}
    ></span>
    <Square class="size-7 fill-current" />
  {:else}
    <Mic class="size-9" />
  {/if}
</button>
