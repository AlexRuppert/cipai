<!-- One bar of 16px, filled in steps of 4px, so that it looks the same everywhere. -->
<script lang="ts">
  import { LEVEL_COLORS } from '@/lib/flashcard/knowledge'

  interface Props {
    level: number
  }
  let { level }: Props = $props()
</script>

<span
  class="block h-1 w-4 overflow-hidden rounded-full bg-surface-500/40"
  aria-hidden="true"
>
  <span
    class={['block h-full', LEVEL_COLORS[level]]}
    style:width={`${level * 4}px`}
  ></span>
</span>
