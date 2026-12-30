<!--
  The large button near the thumb, for what comes next. A tap that comes right after it appeared is
  ignored, because it was meant for the button that was there before.
-->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { hotkey, type KeyAttributes } from '@/lib/shortcuts'
  import type { Snippet } from 'svelte'
  import type { MouseEventHandler } from 'svelte/elements'

  interface Props {
    /** Above the main one, for what is chosen less often. */
    isSecond?: boolean
    /** It keeps its place while it is not shown, so that nothing moves. */
    isShown?: boolean
    isDisabled?: boolean
    /** Its key, if that is not Space, or 1 for the second button. */
    keys?: KeyAttributes
    onmousedown?: MouseEventHandler<HTMLButtonElement>
    onclick: () => void
    children: Snippet
  }
  let {
    isSecond = false,
    isShown = true,
    isDisabled = false,
    keys = hotkey(isSecond ? '1' : 'Space'),
    onmousedown,
    onclick,
    children,
  }: Props = $props()

  const isDoubleTap = createDoubleTapGuard()
</script>

<button
  type="button"
  class={[
    'btn h-14 w-full max-w-sm shrink-0 self-center justify-self-center rounded-full text-base',
    isSecond ? 'preset-tonal' : 'preset-filled-primary-500',
    !isShown && 'invisible',
  ]}
  disabled={isDisabled}
  {...keys}
  {onmousedown}
  onclick={() => {
    if (!isDoubleTap()) onclick()
  }}
>
  {@render children()}
</button>
