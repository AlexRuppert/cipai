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
  class="mx-auto w-fit shrink-0 sm:mx-0"
>
  <SegmentedControl.Control class="rounded-full border-0 p-0.5">
    <SegmentedControl.Indicator class="rounded-full bg-surface-200-800!" />
    {#each options as { value, label, icon: Icon } (value)}
      <SegmentedControl.Item
        {value}
        title={label}
        aria-label={label}
        class="relative h-7 flex-1 px-3 before:absolute before:inset-x-0 before:-inset-y-2 sm:h-8 sm:px-2.5 sm:before:-inset-y-1.5"
      >
        <SegmentedControl.ItemText
          class="text-surface-950-50! data-[state=unchecked]:opacity-60"
        >
          <span class="flex items-center justify-center gap-1.5">
            {#if Icon}<Icon class="size-3.5 sm:size-4" />{/if}
            <span class={['text-xs sm:text-sm', Icon && 'sm:hidden']}>
              {label}
            </span>
          </span>
        </SegmentedControl.ItemText>
        <SegmentedControl.ItemHiddenInput />
      </SegmentedControl.Item>
    {/each}
  </SegmentedControl.Control>
</SegmentedControl>
