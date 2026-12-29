<!-- One of many to pick, such as a tag or list. -->
<script lang="ts" module>
  /** "some" if it applies only to a part of what is selected. */
  export type PickerState = 'all' | 'some' | 'none'
</script>

<script lang="ts">
  import Check from '@lucide/svelte/icons/check'
  import Minus from '@lucide/svelte/icons/minus'

  interface Props {
    label: string
    /** Left out for a row that is gone once it is picked. */
    state?: PickerState
    color?: string
    /** On the right, such as a number of words. */
    detail?: string | number
    /** Belongs to the row above. */
    isNested?: boolean
    isDisabled?: boolean
    onclick: () => void
  }
  let {
    label,
    state,
    color,
    detail,
    isNested = false,
    isDisabled = false,
    onclick,
  }: Props = $props()
</script>

<button
  type="button"
  class={[
    'flex min-h-11 w-full items-center gap-2 rounded px-2 text-left transition-colors duration-150 motion-reduce:transition-none',
    isNested && 'pl-6',
    state === 'all' && 'bg-primary-500/25',
  ]}
  role={state && 'checkbox'}
  aria-checked={state && (state === 'some' ? 'mixed' : state === 'all')}
  disabled={isDisabled}
  {onclick}
>
  {#if color}
    <span
      class="size-3 shrink-0 rounded-full border border-surface-300-700"
      style:background-color={color}
    ></span>
  {/if}
  <span class="min-w-0 flex-1 truncate">{label}</span>
  {#if detail !== undefined}
    <span class="text-sm tabular-nums opacity-70">{detail}</span>
  {/if}
  {#if state === 'all'}
    <Check class="size-4 shrink-0" />
  {:else if state === 'some'}
    <Minus class="size-4 shrink-0" />
  {/if}
</button>
