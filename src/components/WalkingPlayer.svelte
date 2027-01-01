<!-- A round that plays, with the same buttons as on the headphones and the locked screen. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import type { WalkRound } from '@/lib/walking/walk-round.svelte'
  import Pause from '@lucide/svelte/icons/pause'
  import Play from '@lucide/svelte/icons/play'
  import SkipBack from '@lucide/svelte/icons/skip-back'
  import SkipForward from '@lucide/svelte/icons/skip-forward'
  import WalkingProgress from './WalkingProgress.svelte'

  interface Props {
    round: WalkRound
    /** Such as "Word". */
    what: string
    /** What the button "back" does, in a sentence. */
    about: string
  }
  let { round, what, about }: Props = $props()
  const { position, total, isPlaying } = $derived(round)
</script>

<div class="flex flex-col items-center gap-3">
  <p class="text-lg tabular-nums">{what} {position + 1} of {total}</p>
  <WalkingProgress
    heard={position + 1}
    created={round.created}
    {total}
    what={what.toLowerCase()}
  />
  <div class="flex items-center gap-6">
    <button
      type="button"
      class="btn-icon size-14 preset-tonal rounded-full"
      aria-label="Repeat"
      {...hotkey('ArrowLeft', 'Repeat')}
      onclick={() => round.controls?.back()}
    >
      <SkipBack class="size-6" />
    </button>
    <button
      type="button"
      class="btn-icon size-18 preset-filled-primary-500 rounded-full"
      aria-label={isPlaying ? 'Pause' : 'Play'}
      {...hotkey('Space', isPlaying ? 'Pause' : 'Play')}
      onclick={() =>
        isPlaying ? round.controls?.pause() : round.controls?.play()}
    >
      {#if isPlaying}
        <Pause class="size-7" />
      {:else}
        <Play class="size-7" />
      {/if}
    </button>
    <button
      type="button"
      class="btn-icon size-14 preset-tonal rounded-full"
      aria-label="Next"
      {...hotkey('ArrowRight', 'Next')}
      onclick={() => round.controls?.next()}
    >
      <SkipForward class="size-6" />
    </button>
  </div>
</div>
<div class="grid gap-2 text-sm">
  <p role="status">
    {#if round.isWaiting}
      One moment, this sound is still created.
    {:else}
      You can lock the phone.
    {/if}
  </p>
  <p>{about}</p>
</div>
