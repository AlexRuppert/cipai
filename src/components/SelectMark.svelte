<!-- Whether something in a list is selected. -->
<script lang="ts">
  import Check from '@lucide/svelte/icons/check'

  interface Props {
    isOn: boolean
  }
  let { isOn }: Props = $props()
</script>

<span
  class={[
    'flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
    isOn
      ? 'preset-filled-primary-500 ring-transparent'
      : 'ring-surface-400-600',
  ]}
  aria-hidden="true"
>
  {#if isOn}<Check class="size-4" />{/if}
</span>
