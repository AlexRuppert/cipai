<!-- A Chinese sentence in which the words of the grammar pattern stand out. -->
<script lang="ts">
  import { GRAMMAR_MARKS } from '@/lib/grammar/marks'
  import { groupWords, joinWords, readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { readAloud } from '@/lib/speech/tts'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import GrammarWord from './GrammarWord.svelte'

  interface Props {
    /** With pinyin and parts, as in `GrammarPoint.marked`. */
    marked: string
    words: GrammarWords
    /** Then it neither shows the pattern nor can it be heard. */
    isWrong?: boolean
  }
  let { marked, words, isWrong = false }: Props = $props()

  const sentence = $derived(
    readWords(marked).map(({ part, ...word }) => ({
      ...word,
      ...(part && !isWrong && { part }),
    })),
  )
</script>

<div class="flex items-start">
  <div
    lang="zh"
    class="flex min-w-0 flex-1 flex-wrap items-start gap-x-1 gap-y-2 py-1"
  >
    {#each groupWords(sentence) as { words: group, kind, label, after }}
      <span class="flex items-start">
        <span class="inline-flex flex-col items-center">
          <span
            class={[
              'inline-flex items-start gap-1 px-0.5',
              kind && GRAMMAR_MARKS[kind],
            ]}
          >
            {#each group as word}
              <GrammarWord {word} {words} />
            {/each}
          </span>
          {#if label}
            <span
              class="pt-0.5 text-[0.65rem] leading-none opacity-60"
              lang="en"
            >
              {label}
            </span>
          {/if}
        </span>
        {#if after}
          <span class="text-[1.5rem] leading-none opacity-70">{after}</span>
        {/if}
      </span>
    {/each}
  </div>
  {#if !isWrong}
    <button
      type="button"
      class="btn-icon size-11 shrink-0"
      aria-label="Read the sentence aloud"
      title="Read the sentence aloud"
      onclick={() => readAloud(joinWords(sentence))}
    >
      <AudioLines class="size-5" />
    </button>
  {/if}
</div>
