<!-- The end of a round of mixed practice, with the words that were missed. -->
<script lang="ts">
  import { readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { missedWords, type MixedRound } from '@/lib/mixed-practice/round'
  import type { Snippet } from 'svelte'
  import GrammarWord from './GrammarWord.svelte'
  import MainButton from './MainButton.svelte'
  import RoundResult from './RoundResult.svelte'

  interface Props {
    round: MixedRound
    words: GrammarWords
    onRepeat: () => void
    /** Asks AI for another one. */
    newRound: Snippet
  }
  let { round, words, onRepeat, newRound }: Props = $props()

  const missed = $derived(missedWords(round).flatMap(readWords))
</script>

{#snippet rows()}
  {#each missed as word (word.text)}
    <li class="flex min-h-14 items-center gap-3 px-3.5 py-2">
      <GrammarWord {word} {words} />
      <span class="min-w-0 truncate text-sm">
        {words.entry(word)?.definitions?.join(' / ')}
      </span>
    </li>
  {/each}
{/snippet}

<RoundResult
  title={round.theme}
  right={round.answers.filter(Boolean).length}
  total={round.answers.length}
  rows={missed.length ? rows : undefined}
>
  {#snippet actions()}
    <MainButton isSecond onclick={onRepeat}>Play again</MainButton>
    {@render newRound()}
  {/snippet}
</RoundResult>
