<!--
  A button whose popover or menu is created on the first tap. Lists show hundreds of such
  buttons, and even a closed Skeleton popup costs time. The button is never replaced:
  Skeleton finds it by its id and handles position, focus and closing as usual.
-->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { POPUP_ROOM } from '@/lib/popup-room'
  import { Menu, Popover, Portal } from '@skeletonlabs/skeleton-svelte'
  import { tick, type ComponentProps, type Snippet } from 'svelte'

  interface Props extends CustomElement {
    kind: 'popover' | 'menu'
    open?: boolean
    onOpenChange?: (open: boolean) => void
    /** For menus: the value of the chosen item. */
    onSelect?: (value: string) => void
    placement?: 'top' | 'top-end' | 'bottom'
    /** For popovers: gets the focus instead of the first control. */
    initialFocusEl?: ComponentProps<typeof Popover>['initialFocusEl']
    /** Inside the button. */
    trigger: Snippet
    /** The `Content` of the popover or menu; exists only while it is open. */
    children: Snippet
  }
  let {
    kind,
    open = $bindable(false),
    onOpenChange,
    onSelect,
    placement,
    initialFocusEl,
    trigger,
    children,
    ...rest
  }: Props = $props()

  const id = $props.id()
  let isCreated = $state<boolean>(false)

  function setOpen(next: boolean) {
    open = next
    onOpenChange?.(next)
  }

  async function toggle() {
    if (!isCreated) {
      isCreated = true
      await tick() // only a closed popup that opens moves the focus into it
    }
    setOpen(!open)
  }

  function handleKey(event: KeyboardEvent) {
    if (kind !== 'menu' || event.key !== 'ArrowDown' || open) return
    event.preventDefault()
    toggle()
  }

  const shared = $derived({
    ids: { trigger: id, content: `${id}-content` },
    open,
    onOpenChange: (details: { open: boolean }) => setOpen(details.open),
    positioning: { ...POPUP_ROOM, ...(placement && { placement }) },
  })
</script>

<button
  type="button"
  {id}
  aria-haspopup={kind === 'menu' ? 'menu' : 'dialog'}
  aria-expanded={open}
  aria-controls={open ? `${id}-content` : undefined}
  {...rest}
  onclick={toggle}
  onkeydown={handleKey}
>
  {@render trigger()}
</button>

{#if isCreated}
  {#if kind === 'menu'}
    <Menu {...shared} onSelect={({ value }) => onSelect?.(value)}>
      {#if open}
        <Portal>
          <Menu.Positioner>{@render children()}</Menu.Positioner>
        </Portal>
      {/if}
    </Menu>
  {:else}
    <Popover {...shared} {initialFocusEl}>
      {#if open}
        <Portal>
          <Popover.Positioner>{@render children()}</Popover.Positioner>
        </Portal>
      {/if}
    </Popover>
  {/if}
{/if}
