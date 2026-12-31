<!-- Digits to type a number without the keyboard of the phone, which would cover the screen. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import Delete from '@lucide/svelte/icons/delete'

  interface Props {
    value: string
    /** Between two parts, such as hours and minutes. */
    separator?: string
    maxLength: number
    isDisabled: boolean
  }
  let {
    value = $bindable(),
    separator,
    maxLength,
    isDisabled,
  }: Props = $props()

  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
  const LOOK =
    'flex h-13 items-center justify-center rounded-lg bg-surface-500/10 text-2xl ring-1 ring-surface-300-700 transition-colors duration-100 ring-inset active:bg-surface-500/30 disabled:opacity-40 motion-reduce:transition-none'

  function add(text: string) {
    if (value.length < maxLength) value += text
  }
</script>

<div
  class="grid w-full max-w-sm grid-cols-3 gap-1.5"
  role="group"
  aria-label="Digits"
>
  {#each KEYS as key (key)}
    {@render digit(key)}
  {/each}
  {#if separator}
    <!-- one key for all of them, as ":" needs two and "/" opens the search -->
    <button
      type="button"
      class={LOOK}
      disabled={isDisabled || !value || value.includes(separator)}
      {...hotkey('.', 'Next part')}
      onclick={() => add(separator)}
    >
      {separator}
    </button>
  {:else}
    <span></span>
  {/if}
  {@render digit('0')}
  <button
    type="button"
    class={LOOK}
    aria-label="Delete the last digit"
    disabled={isDisabled || !value}
    {...hotkey('Backspace', 'Delete the last digit')}
    onclick={() => (value = value.slice(0, -1))}
  >
    <Delete class="size-6" />
  </button>
</div>

{#snippet digit(key: string)}
  <button
    type="button"
    class={LOOK}
    disabled={isDisabled}
    {...hotkey(key)}
    onclick={() => add(key)}
  >
    {key}
  </button>
{/snippet}
