<!-- A first look at a word: nothing is rated. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { shortcutKey } from '@/lib/shortcuts'

  interface Props {
    isRevealed: boolean
    isDisabled?: boolean
    onReveal: () => void
    onDone: (isKnown: boolean) => void
  }
  let { isRevealed, isDisabled = false, onReveal, onDone }: Props = $props()

  const isSecondTap = createDoubleTapGuard()

  function handleMainButton() {
    if (isSecondTap()) return
    if (isRevealed) onDone(false)
    else onReveal()
  }

  function handleKey(event: KeyboardEvent) {
    if (isDisabled || shortcutKey(event) !== ' ') return
    event.preventDefault()
    handleMainButton()
  }
</script>

<svelte:window onkeydown={handleKey} />

<button
  type="button"
  class={[
    'btn h-14 w-full rounded-full preset-tonal text-base',
    isRevealed && 'invisible',
  ]}
  disabled={isDisabled}
  onclick={() => onDone(true)}
>
  I know this
</button>
<button
  type="button"
  class="btn h-14 w-full rounded-full preset-filled-primary-500 text-base"
  disabled={isDisabled}
  onclick={handleMainButton}
>
  {isRevealed ? 'Ask me later' : 'Show me'}
</button>
