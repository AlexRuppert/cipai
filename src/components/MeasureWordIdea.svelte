<!-- What a measure word is used for. -->
<script lang="ts">
  import type { MeasureWord } from '@/lib/measure-words/measure-words'

  interface Props {
    measure: MeasureWord
  }
  let { measure }: Props = $props()
</script>

<p>
  <span class="text-xl" lang="zh">{measure.text}</span>
  is for {measure.idea}.
</p>
{#if measure.hint}
  <p class="text-sm opacity-80">{measure.hint}</p>
{/if}
