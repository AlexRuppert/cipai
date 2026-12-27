<!-- After an answer in mixed practice: what is right, with its meaning. -->
<script lang="ts">
  import { scrollToShow, takeFocus } from '@/lib/focus'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    allWords,
    highlight,
    mistakesOf,
    textOf,
    type MixedQuestion,
  } from '@/lib/mixed-practice/round'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import GrammarSentence from './GrammarSentence.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import NewWords from './NewWords.svelte'

  interface Props {
    question: MixedQuestion
    isRight: boolean
    /** The choices that were wrong. */
    chosen?: readonly string[]
    words: GrammarWords
    onRemove: () => void
  }
  let { question, isRight, chosen = [], words, onRemove }: Props = $props()

  const mistakes = $derived(mistakesOf(question, chosen))
</script>

{#snippet translated(zh: string, en: string)}
  <div>
    <GrammarSentence marked={zh} {words} />
    <p class="opacity-80">{en}</p>
  </div>
{/snippet}

<section
  class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-2 rounded-lg bg-surface-500/10 p-4 pb-1"
  {@attach scrollToShow}
>
  <h2
    class={[
      'font-medium outline-none',
      isRight ? 'text-success-300' : 'text-error-300',
    ]}
    tabindex="-1"
    {@attach takeFocus}
  >
    {isRight ? 'Right' : 'Not quite'}
  </h2>
  {#each mistakes as { zh, why } (zh)}
    <div class="border-l-2 border-error-400 pl-3">
      <GrammarSentence marked={zh} {words} isWrong />
      {#if why}<p>{why}</p>{/if}
    </div>
  {/each}
  {#if !isRight}<h3 class="heading">This is right</h3>{/if}
  {#if question.kind === 'riddle'}
    <GrammarSentence marked={question.word} {words} />
    {#each question.clues as { zh, en }}
      {@render translated(zh, en)}
    {/each}
  {:else if question.kind === 'reply'}
    {@render translated(
      highlight(question.sentence, textOf(question.word)),
      question.en,
    )}
    <h3 class="heading">Reply</h3>
    {@render translated(question.reply.zh, question.reply.en)}
  {:else if question.kind === 'mystery'}
    {const proof = $derived(question.story[question.proof]!)}
    {@render translated(question.ask.zh, question.ask.en)}
    <p class="font-medium">{question.answer}</p>
    {#if question.why}<p>{question.why}</p>{/if}
    <div class="rounded-lg px-2 ring-1 ring-success-400 ring-inset">
      {@render translated(proof.zh, proof.en)}
    </div>
    <h3 class="heading">The whole story</h3>
    {#each question.story as { zh, en }}
      {@render translated(highlight(zh, textOf(question.word)), en)}
    {/each}
  {:else}
    <GrammarSentence
      marked={highlight(
        question.sentence,
        textOf(question.kind === 'odd' ? question.right : question.word),
      )}
      {words}
    />
    <p>{question.en}</p>
    {#if question.kind === 'odd' && question.why}
      <div class="border-l-2 border-error-400 pl-3">
        <GrammarSentence marked={question.odd} {words} isWrong />
        <p>{question.why}</p>
      </div>
    {/if}
  {/if}
  <NewWords shown={allWords(question)} {words} />
  <div class="flex items-center justify-between gap-2">
    {@render aiBadge()}
    <button
      type="button"
      class="flex min-h-11 items-center gap-1.5 text-sm"
      title="It is not asked again, and this answer does not count"
      onclick={onRemove}
    >
      <Trash2 class="size-4 opacity-60" />
      Remove question
    </button>
  </div>
</section>
