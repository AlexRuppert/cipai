<!--
  An English text with Chinese in it, which has pinyin and can be tapped. All lines are as far apart as
  those with pinyin: the pinyin hangs into the space below its line instead of making it taller.
-->
<script lang="ts">
  import { readWords, splitChinese } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import type { Snippet } from 'svelte'
  import GrammarWord from './GrammarWord.svelte'

  interface Props {
    text: string
    /** As in `GrammarPoint`. */
    marked: Record<string, string>
    words: GrammarWords
    /** After the last word. */
    end?: Snippet
  }
  let { text, marked, words, end }: Props = $props()
</script>

<span class="block pb-1.5 leading-10">
  {#each splitChinese(text) as piece}{#if piece.isChinese}<span
        lang="zh"
        class="mx-0.5 -mb-3.5 inline-flex flex-wrap items-start gap-x-0.5"
      >
        {#each readWords(marked[piece.text] ?? piece.text) as word}
          <GrammarWord {word} {words} isSmall />
        {/each}
      </span>{:else}{piece.text}{/if}{/each}{@render end?.()}
</span>
