<!--
  Presses the button that has the pressed key, moves through lists with the arrows, and shows the keys
  on their buttons after a tap on Alt until the next key or click. Not while it is held: that invites
  to press Alt with Space, which belongs to Windows. Place it before the screens: a key that
  is used here does nothing in their own handlers.
-->
<script lang="ts">
  import { moveInList } from '@/lib/list-keys'
  import {
    isTyping,
    openPopup,
    pressHotkey,
    reachableKeys,
  } from '@/lib/shortcuts'

  interface Props {
    /** Alt with a digit. Returns whether it leads anywhere. */
    onScreen: (digit: number, hasPopup: boolean) => boolean
  }
  let { onScreen }: Props = $props()

  let labels = $state.raw<{ key: string; x: number; y: number }[]>([])
  /** Alt is down, and nothing else was pressed since. */
  let isTap = false

  function show() {
    // while typing, letters are text
    const onlyScreens = isTyping(document.activeElement)
    labels = [...reachableKeys()].flatMap(([key, element]) => {
      if (onlyScreens && !key.startsWith('Alt')) return []
      const { left, top, right, bottom } = element.getBoundingClientRect()
      const isOutside =
        bottom < 0 || right < 0 || top > innerHeight || left > innerWidth
      return isOutside ? [] : { key, x: Math.max(left, 4), y: Math.max(top, 4) }
    })
  }

  function hide() {
    isTap = false
    labels = []
  }

  function handleAlt(event: KeyboardEvent) {
    // otherwise the browser moves the focus to its menu
    event.preventDefault()
    if (event.repeat) return
    const wasShown = labels.length > 0
    hide()
    isTap = !wasShown
  }

  function handleKeyUp(event: KeyboardEvent) {
    if (event.key !== 'Alt') return
    event.preventDefault()
    if (isTap) show()
    isTap = false
  }

  /** By its place, because Option changes the character on a Mac. */
  function digitWithAlt(event: KeyboardEvent): number | null {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return null
    return Number(/^Digit([1-9])$/.exec(event.code)?.[1] ?? 0) || null
  }

  function leaveSearch(event: KeyboardEvent): boolean {
    const { target } = event
    if (!(target instanceof HTMLInputElement) || target.type !== 'search')
      return false
    if (event.key !== 'Escape' || openPopup()) return false
    // the browser would empty the field
    event.preventDefault()
    target.blur()
    return true
  }

  function moveWithArrow(event: KeyboardEvent) {
    const { key, target } = event
    const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : null
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.shiftKey || openPopup()?.role === 'menu') return
    if (
      target instanceof Element &&
      target.matches('input, textarea, select')
    ) {
      const isSearch = (target as HTMLInputElement).type === 'search'
      if (!isSearch || step < 0) return
    }
    if (moveInList(step, event.repeat)) event.preventDefault()
  }

  /** After a click in a list, the list itself has the focus and would scroll. */
  function handleFocusedList(event: KeyboardEvent) {
    const { target } = event
    if (!(target instanceof Element && target.matches('[data-svl-viewport]')))
      return
    moveWithArrow(event)
    if (event.defaultPrevented) event.stopPropagation()
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.isComposing || event.defaultPrevented) return
    if (event.key === 'Alt' && !event.ctrlKey) return handleAlt(event)
    hide()
    const digit = digitWithAlt(event)
    if (digit !== null) {
      if (!event.repeat && onScreen(digit, !!openPopup()))
        event.preventDefault()
    } else if (!leaveSearch(event) && !pressHotkey(event)) moveWithArrow(event)
  }
</script>

<svelte:window
  onkeydowncapture={handleFocusedList}
  onkeydown={handleKeyDown}
  onkeyup={handleKeyUp}
  onblur={hide}
  onresize={hide}
  onpointerdown={hide}
  onwheel={hide}
/>

{#if labels.length}
  <div aria-hidden="true">
    {#each labels as { key, x, y } (key)}
      <kbd
        class="animate-rise-in pointer-events-none fixed z-60 -translate-1/4 rounded-md border border-surface-500 bg-surface-950 px-1.5 py-0.5 font-sans text-xs leading-4 font-medium text-surface-50 shadow-md"
        style:left={`${x}px`}
        style:top={`${y}px`}
      >
        {key}
      </kbd>
    {/each}
  </div>
{/if}
