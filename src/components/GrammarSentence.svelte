<!-- A Chinese sentence in which the words of the grammar pattern stand out. -->
<script lang="ts">
  import { readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import type { Snippet } from 'svelte'
  import GrammarWord from './GrammarWord.svelte'
  import SentenceLine from './SentenceLine.svelte'

  interface Props {
    /** With pinyin and parts, as in `GrammarPoint.marked`. */
    marked: string
    words: GrammarWords
    translation?: string
    /** Instead of the plain translation. */
    children?: Snippet
    /** Then it neither shows the pattern nor can it be heard. */
    isWrong?: boolean
  }
  let {
    marked,
    words,
    translation,
    children,
    isWrong = false,
  }: Props = $props()

  const sentence = $derived(
    readWords(marked).map(({ part, ...word }) => ({
      ...word,
      ...(part && !isWrong && { part }),
    })),
  )
</script>

<SentenceLine words={sentence} {translation} {children} {isWrong}>
  {#snippet word(word)}<GrammarWord {word} {words} />{/snippet}
</SentenceLine>
