<!-- After an answer in mixed practice: what is right, with its meaning. -->
<script lang="ts">
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    allWords,
    highlight,
    mistakesOf,
    textOf,
    type MixedQuestion,
  } from '@/lib/mixed-practice/round'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import AnswerBox from './AnswerBox.svelte'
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
  <GrammarSentence marked={zh} {words} translation={en} />
{/snippet}

<AnswerBox {isRight} class="pb-1">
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
      translation={question.en}
    />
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
</AnswerBox>
