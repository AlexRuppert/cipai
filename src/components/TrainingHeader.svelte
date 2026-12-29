<!-- The top of a training that fills the screen. -->
<script lang="ts">
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import X from '@lucide/svelte/icons/x'
  import { Progress } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    done: number
    /** 0 while there is no round. */
    total: number
    leaveLabel?: string
    /** Needed with `onChoose`. */
    choiceLabel?: string
    onLeave: () => void
    /** Opens the choices; undefined while there is nothing to choose. */
    onChoose?: () => void
    /** Buttons on the right. */
    children?: Snippet
  }
  let {
    done,
    total,
    leaveLabel = 'Leave the training',
    choiceLabel,
    onLeave,
    onChoose,
    children,
  }: Props = $props()
</script>

<div class="flex shrink-0 items-center gap-1 px-2 pt-2 pb-1 sm:gap-2">
  <button
    type="button"
    class="btn-icon size-11 shrink-0 rounded-full hover:preset-tonal"
    aria-label={leaveLabel}
    onclick={onLeave}
  >
    <X class="size-5" />
  </button>
  {#if total}
    <Progress value={(done / total) * 100} max={100} aria-hidden="true">
      <Progress.Track class="bg-secondary-50-950">
        <Progress.Range class="bg-secondary-500" />
      </Progress.Track>
    </Progress>
    <p class="text-sm whitespace-nowrap tabular-nums opacity-70">
      {done}/{total}
    </p>
  {/if}
  {@render children?.()}
  {#if onChoose}
    <button
      type="button"
      class="btn-icon ml-auto size-11 shrink-0 rounded-full hover:preset-tonal"
      aria-label={choiceLabel}
      title={choiceLabel}
      onclick={onChoose}
    >
      <SlidersHorizontal class="size-5" />
    </button>
  {/if}
</div>
