<!-- A pattern such as 把 + object + verb, marked in the same way as in the sentences. -->
<script lang="ts">
  import { splitChinese } from '@/lib/grammar/grammar'
  import { GRAMMAR_MARKS } from '@/lib/grammar/marks'

  interface Props {
    pattern: string
    /** Shows blanks for the Chinese words, for a question about them. */
    isHidden?: boolean
  }
  let { pattern, isHidden = false }: Props = $props()
</script>

{#each splitChinese(pattern) as { text, isChinese }}{#if isChinese && isHidden}<span
      class="inline-block w-6 border-b-2 border-dashed border-surface-400"
      role="img"
      aria-label="blank"
    ></span>{:else if isChinese}<span
      lang="zh"
      class={['px-1', GRAMMAR_MARKS.fixed]}
    >
      {text}
    </span>{:else}{text}{/if}{/each}
