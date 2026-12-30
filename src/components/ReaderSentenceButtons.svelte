<!-- For the sentence that is marked in the text: explain it, hear it or copy it. -->
<script lang="ts">
  import { canExplain } from '@/lib/reader/sentence-explanation'
  import type { SentencePiece } from '@/lib/reader/sentence-parts'
  import { hotkey } from '@/lib/shortcuts'
  import { awaitedText, readAloud } from '@/lib/speech/tts'
  import { explainInText, sentenceState } from '@/stores/text-help'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import AiAskButton from './AiAskButton.svelte'
  import CopyButton from './CopyButton.svelte'

  interface Props {
    sentence: string
    /** Its words, as the text shows them. */
    pieces: SentencePiece<unknown>[]
    /** Null while the text is only on this device. */
    textId: number | null
    /** Whether the explanation is shown. */
    isOpen: boolean
    onOpen: (isOpen: boolean) => void
  }
  let { sentence, pieces, textId, isOpen, onOpen }: Props = $props()

  const status = $derived(sentenceState(sentence))
  const isExplained = $derived(!!status?.answer)

  function explain() {
    if (isExplained) return onOpen(!isOpen)
    onOpen(true)
    explainInText(sentence, textId)
  }
</script>

{#if isExplained || canExplain(sentence)}
  <AiAskButton
    label="Sentence"
    busyLabel="Asking…"
    title="Explain the sentence"
    key="T"
    isBusy={status?.isLoading}
    isOpen={isExplained ? isOpen : undefined}
    onclick={explain}
  />
{/if}
<button
  type="button"
  class={[
    'btn-icon size-11 shrink-0',
    awaitedText.value === sentence && 'animate-awaited',
  ]}
  aria-label="Read the sentence aloud"
  {...hotkey('R', 'Read the sentence aloud')}
  onclick={() => readAloud({ text: sentence, words: pieces, place: 'reader' })}
>
  <AudioLines class="size-5" />
</button>
<CopyButton
  charText={sentence}
  pinyinText={pieces.flatMap(({ pinyin }) => pinyin || []).join(' ')}
  class="opacity-60"
/>
