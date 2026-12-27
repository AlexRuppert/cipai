<!-- A vertical menu to choose one of several, for choices that do not fit into a row. -->
<script lang="ts" module>
  export interface Choice<T> {
    value: T
    label: string
    /** Smaller, below the label. */
    detail?: string
  }
</script>

<script lang="ts" generics="T extends string | number | null">
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import Check from '@lucide/svelte/icons/check'
  import BottomSheet from './BottomSheet.svelte'

  interface Props {
    title: string
    options: Choice<T>[]
    /** The current one; left out where there is none. */
    value?: T
    onChoose: (value: T) => void
    onClose: () => void
  }
  let { title, options, value, onChoose, onClose }: Props = $props()

  function choose(chosen: T) {
    onClose()
    onChoose(chosen)
  }
</script>

<BottomSheet {title} {onClose}>
  <ul class="divide-y divide-surface-300-700">
    {#each options as option (option.value)}
      {const isCurrent = $derived(option.value === value)}
      <li>
        <button
          type="button"
          class={[
            'flex min-h-12 w-full items-center gap-2 py-1.5 text-left',
            isCurrent && 'text-primary-300',
          ]}
          aria-current={isCurrent ? 'true' : undefined}
          onclick={() => choose(option.value)}
        >
          <span class="min-w-0 flex-1 wrap-anywhere">
            <span class="block">{option.label}</span>
            {#if option.detail}
              <span class="block text-sm opacity-70">{option.detail}</span>
            {/if}
          </span>
          {#if isCurrent}<Check class="size-4 shrink-0" />{/if}
        </button>
      </li>
    {/each}
  </ul>
  {#snippet footer()}
    <Dialog.CloseTrigger class="btn preset-tonal h-11 flex-1">
      Close
    </Dialog.CloseTrigger>
  {/snippet}
</BottomSheet>
