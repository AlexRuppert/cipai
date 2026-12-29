<!-- One setting with its control on the right: a checkbox, or what is given as children. -->
<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    label: string
    icon?: LucideIcon
    /** Below, in one or two short sentences. */
    hint?: string
    /** Of the checkbox. */
    isOn?: boolean
    onSwitch?: (isOn: boolean) => void
    children?: Snippet
  }
  let { label, icon: Icon, hint, isOn, onSwitch, children }: Props = $props()
</script>

<label
  class="grid w-full grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-surface-300-700 p-3 text-left"
>
  <span class="inline-flex items-center gap-2 text-sm">
    {#if Icon}<Icon class="size-4 shrink-0" />{/if}
    {label}
  </span>
  {#if children}
    {@render children()}
  {:else}
    <input
      class="checkbox"
      type="checkbox"
      checked={isOn}
      onchange={(event) => onSwitch?.(event.currentTarget.checked)}
    />
  {/if}
  {#if hint}
    <span class="col-span-2 text-xs opacity-70">{hint}</span>
  {/if}
</label>
