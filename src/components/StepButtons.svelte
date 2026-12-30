<!-- One or two buttons for a step that is not rated. The main one never moves. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import MainButton from './MainButton.svelte'

  interface Props {
    main: string
    /** Above the main button; the content above gets its place without it. */
    second?: string
    isDisabled?: boolean
    onMain: () => void
    onSecond?: () => void
  }
  let { main, second, isDisabled = false, onMain, onSecond }: Props = $props()

  /** For both. */
  const isSecondTap = createDoubleTapGuard()

  function handleTap(action?: () => void) {
    if (!isDisabled && !isSecondTap()) action?.()
  }
</script>

{#if second}
  <MainButton isSecond {isDisabled} onclick={() => handleTap(onSecond)}>
    {second}
  </MainButton>
{/if}
<MainButton {isDisabled} onclick={() => handleTap(onMain)}>{main}</MainButton>
