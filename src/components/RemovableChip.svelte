<!-- Something chosen, such as a filter, that a tap removes. -->
<script lang="ts">
  import X from '@lucide/svelte/icons/x'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    text: string
    /** What a tap does. */
    label: string
    /** Before what is written before it in the same row. */
    isFirst?: boolean
    onclick: () => void
  }
  let { text, label, isFirst = false, onclick }: Props = $props()
</script>

<span
  class={[
    'animate-rise-in max-w-full min-w-0 shrink-0',
    isFirst && 'order-first',
  ]}
>
  <FilterChip isOn {label} {onclick}>
    <span class="max-w-48 truncate">{text}</span>
    <X class="size-3.5 shrink-0" />
  </FilterChip>
</span>
