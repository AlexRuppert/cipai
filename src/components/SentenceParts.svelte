<!-- A sentence in units of meaning, each with what it means here. -->
<script lang="ts">
  import { GRAMMAR_MARKS } from '@/lib/grammar/marks'
  import type { SentencePart } from '@/lib/reader/sentence-explanation'
  import { groupPieces, type SentencePiece } from '@/lib/reader/sentence-parts'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import ChineseWord from './ChineseWord.svelte'

  interface Props {
    parts: SentencePart[]
    pieces: SentencePiece<PhraseDto.Output.Get>[]
    addedKeys?: ReadonlySet<string>
    onAdded?: (key: string) => void
  }
  let { parts, pieces, addedKeys, onAdded }: Props = $props()
</script>

{#snippet punctuation(text: string)}
  {#if text}
    <span class="text-[1.5rem] leading-none opacity-70" lang="zh">{text}</span>
  {/if}
{/snippet}

<ul
  class="flex flex-wrap items-start gap-x-2 gap-y-3 py-1"
  aria-label="Parts of the sentence"
>
  {#each groupPieces(pieces, parts) as { before, pieces: words, after, meaning }}
    <li class="flex max-w-full items-start">
      {@render punctuation(before)}
      <span class="flex min-w-0 flex-col items-center">
        <span
          class={[
            'flex flex-wrap items-start gap-1 px-0.5',
            meaning && GRAMMAR_MARKS.slot,
          ]}
          lang="zh"
        >
          {#each words as word}
            <ChineseWord {...word} {addedKeys} {onAdded} />
          {/each}
        </span>
        {#if meaning}
          <span
            class="max-w-28 pt-1 text-center text-xs leading-tight text-primary-200"
          >
            {meaning}
          </span>
        {/if}
      </span>
      {@render punctuation(after)}
    </li>
  {/each}
</ul>
