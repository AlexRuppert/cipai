<!-- A step of a training, laid out as in the review: buttons near the thumb, the rest scrolls. -->
<script lang="ts">
  import { takeFocus } from '@/lib/focus'
  import { keepToastsAbove } from '@/lib/toast-room'
  import type { Snippet } from 'svelte'

  interface Props {
    label: string
    children: Snippet
    /** They stay in place at the bottom. */
    actions: Snippet
  }
  let { label, children, actions }: Props = $props()
</script>

<!-- on a wide screen the buttons stay near the content -->
<div
  class="flex min-h-0 grow flex-col md:mx-auto md:max-h-160 md:w-full md:max-w-lg"
>
  <div
    class="min-h-0 grow overflow-y-auto overscroll-contain px-4 pt-2 pb-4 outline-none"
    role="group"
    aria-label={label}
    tabindex="-1"
    {@attach takeFocus}
  >
    <div class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-4">
      {@render children()}
    </div>
  </div>
  <!-- the same height for every step, so that nothing moves -->
  <div
    class="relative flex min-h-[calc(--spacing(66)+env(safe-area-inset-bottom))] w-full shrink-0 flex-col items-center justify-end gap-3 px-2 pb-[calc(--spacing(5)+env(safe-area-inset-bottom))]"
    {@attach keepToastsAbove}
  >
    {@render actions()}
  </div>
</div>
