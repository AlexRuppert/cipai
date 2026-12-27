<!-- What is not done all the time, behind one icon and with words: less clutter than a row of icons. -->
<script lang="ts" module>
  import type { LucideIcon } from '@lucide/svelte'

  export interface MenuAction {
    label: string
    icon: LucideIcon
    /** For something that is on or off; the menu then stays open. */
    isOn?: boolean
    onSelect: () => void
  }
</script>

<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import Check from '@lucide/svelte/icons/check'
  import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical'
  import { Menu } from '@skeletonlabs/skeleton-svelte'
  import LazyPopup from './LazyPopup.svelte'

  interface Props {
    actions: MenuAction[]
    /** Says what the actions are about, if that is not obvious. */
    label?: string
    class?: CustomElement['class']
  }
  let { actions, label = 'More actions', class: className }: Props = $props()
</script>

<LazyPopup
  kind="menu"
  placement="top-end"
  onSelect={(value) =>
    actions.find((action) => action.label === value)?.onSelect()}
  class={['btn-icon size-11 shrink-0', className]}
  aria-label={label}
  title={label}
>
  {#snippet trigger()}
    <EllipsisVertical class="size-4 opacity-60" />
  {/snippet}
  <Menu.Content class="animate-rise-in">
    {#each actions as { label, icon: Icon, isOn } (label)}
      {const isToggle = $derived(isOn !== undefined)}
      <Menu.Item
        value={label}
        class="h-11"
        closeOnSelect={!isToggle}
        {...isToggle && { role: 'menuitemcheckbox', 'aria-checked': isOn }}
      >
        <Icon class="size-4" />
        <Menu.ItemText>{label}</Menu.ItemText>
        {#if isToggle}
          <Check class={['ml-auto size-4', !isOn && 'invisible']} />
        {/if}
      </Menu.Item>
    {/each}
  </Menu.Content>
</LazyPopup>
