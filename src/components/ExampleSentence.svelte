<!-- The example of an entry or of AI, whose words are found when it is shown. -->
<script lang="ts">
  import { ExampleWords } from '@/lib/reader/example-words.svelte'
  import { markWord, type SentencePiece } from '@/lib/reader/sentence-parts'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { Snippet } from 'svelte'
  import ChineseWord from './ChineseWord.svelte'
  import SentenceLine from './SentenceLine.svelte'

  interface Props {
    example: { charText: string; pinyinText: string; translation: string }
    /** Stands out in the sentence. */
    markedText?: string
    /** Instead of the plain translation. Gets the words of the sentence. */
    translationElement?: Snippet<[SentencePiece<PhraseDto.Output.Get>[]]>
  }
  let { example, markedText = '', translationElement }: Props = $props()

  const charText = $derived(example.charText)
  const pinyinText = $derived(example.pinyinText)
  const words = $derived(new ExampleWords(charText, pinyinText))
</script>

{#snippet below()}{@render translationElement?.(words.pieces)}{/snippet}

<SentenceLine
  words={markWord(words.pieces, markedText)}
  translation={example.translation}
  children={translationElement && below}
>
  {#snippet word({ text, pinyin, entry })}
    <ChineseWord {text} {pinyin} {entry} />
  {/snippet}
</SentenceLine>
