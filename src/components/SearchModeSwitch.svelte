<!--
  Switches between two views of a screen, also as the `leading` part of a SearchInput. Options
  with an icon show their label on phones only.
-->
<script lang="ts" generics="T extends string">
  import type { LucideIcon } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'

  interface Props {
    value: T
    options: { value: T; label: string; icon?: LucideIcon }[]
    onChange: (value: T) => void
  }
  let { value, options, onChange }: Props = $props()
</script>

<SegmentedControl
  {value}
  onValueChange={(details) => onChange(details.value as T)}
  class="w-full shrink-0 sm:w-auto"
>
  <SegmentedControl.Control class="rounded-full border-0 p-0.5">
    <SegmentedControl.Indicator class="rounded-full" />
    {#each options as { value, label, icon: Icon } (value)}
      <SegmentedControl.Item
        {value}
        title={label}
        aria-label={label}
        class="relative h-8 flex-1 px-2.5 before:absolute before:inset-x-0 before:-inset-y-1.5"
      >
        <SegmentedControl.ItemText>
          <span class="flex items-center justify-center gap-2">
            {#if Icon}<Icon class="size-4" />{/if}
            <span class={['text-sm', Icon && 'sm:hidden']}>{label}</span>
          </span>
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
    {/each}
  </SegmentedControl.Control>
</SegmentedControl>
