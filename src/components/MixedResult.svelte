<!-- The end of a round of mixed practice, with the words that were missed. -->
<script lang="ts">
  import { readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { missedWords, type MixedRound } from '@/lib/mixed-practice/round'
  import type { Snippet } from 'svelte'
  import GrammarWord from './GrammarWord.svelte'
  import TrainingStep from './TrainingStep.svelte'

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

<TrainingStep label="Result">
  <h2 class="heading text-lg">{round.theme}</h2>
  <p>
    {round.answers.filter(Boolean).length} of {round.answers.length} right
  </p>
  {#if missed.length}
    <section class="grid grid-cols-[minmax(0,1fr)] gap-2">
      <h3 class="heading">Worth another look</h3>
      <ul class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10">
        {#each missed as word (word.text)}
          <li class="flex min-h-14 items-center gap-3 px-3.5 py-2">
            <GrammarWord {word} {words} />
            <span class="min-w-0 truncate text-sm">
              {words.entry(word)?.definitions?.join(' / ')}
            </span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
  {#snippet actions()}
    <button
      type="button"
      class="btn preset-tonal h-12 w-full max-w-sm rounded-full text-base"
      onclick={onRepeat}
    >
      Play again
    </button>
    {@render newRound()}
  {/snippet}
</TrainingStep>
