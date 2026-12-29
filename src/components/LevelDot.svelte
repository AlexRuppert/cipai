<!-- How well a word of the library is known, where there is no room for the name of the level. -->
<script lang="ts">
  import { LEVEL_COLORS, LEVEL_NAMES } from '@/lib/flashcard/knowledge'

  interface Props {
    level: number
  }
  let { level }: Props = $props()
</script>

<span
  class={[
    'size-2 shrink-0 rounded-full',
    LEVEL_COLORS[level] || 'ring-1 ring-surface-500',
  ]}
  role="img"
  aria-label={`In your library: ${LEVEL_NAMES[level]}`}
  title={LEVEL_NAMES[level]}
></span>
