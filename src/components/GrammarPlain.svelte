<!-- Words of a grammar question with pinyin, before the answer: nothing is marked or can be opened. -->
<script lang="ts">
  import type { MarkedWord } from '@/lib/grammar/grammar'
  import GrammarWord from './GrammarWord.svelte'

  interface Props {
    words: MarkedWord[]
  }
  let { words }: Props = $props()
</script>

<span class="inline-flex flex-wrap items-start gap-x-1 gap-y-2" lang="zh">
  {#each words as word}
    {#if word.pinyin}
      <GrammarWord {word} />
    {:else}
      <span class="text-[1.5rem] leading-none opacity-70">{word.text}</span>
    {/if}
  {/each}
</span>
