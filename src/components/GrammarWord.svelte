<!-- A word in a grammar text. -->
<script lang="ts">
  import type { MarkedWord } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import ChineseWord from './ChineseWord.svelte'

  interface Props {
    word: MarkedWord
    /** Without them, a tap on the word does nothing. */
    words?: GrammarWords
    /** Inside an English text. */
    isSmall?: boolean
  }
  let { word, words, isSmall }: Props = $props()
</script>

<ChineseWord
  text={word.text}
  pinyin={word.pinyin}
  entry={words?.entry(word)}
  addedKeys={words?.addedKeys}
  onAdded={(key) => words?.addedKeys.add(key)}
  {isSmall}
/>
