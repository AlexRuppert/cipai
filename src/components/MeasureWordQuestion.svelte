<!-- Which measure word goes with a noun, or which noun with a measure word. Created anew for each question. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { joinWords, readWords, type MarkedWord } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { GENERAL, MEASURE_WORDS } from '@/lib/measure-words/measure-words'
  import {
    fits,
    phraseOf,
    type MeasureQuestion,
  } from '@/lib/measure-words/round'
  import AnswerBox from './AnswerBox.svelte'
  import AnswerOptions from './AnswerOptions.svelte'
  import GapSentence from './GapSentence.svelte'
  import GrammarPlain from './GrammarPlain.svelte'
  import GrammarSentence from './GrammarSentence.svelte'
  import MainButton from './MainButton.svelte'
  import MeasureWordIdea from './MeasureWordIdea.svelte'
  import NewWords from './NewWords.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: MeasureQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext }: Props = $props()

  const { measure, noun } = $derived(question)
  const isAboutNoun = $derived(question.kind === 'noun')
  const title = $derived(
    isAboutNoun ? 'Which one goes with it?' : 'Which measure word is usual?',
  )
  const right = $derived(isAboutNoun ? noun.text : measure.text)
  const marked = $derived(phraseOf(noun))
  const groups = $derived(
    readWords(marked).map(({ text, pinyin }) => ({
      words: [{ text, pinyin }],
      after: '',
    })),
  )
  /** Others that are right for the noun, but were not offered. */
  const also = $derived(
    MEASURE_WORDS.filter((other) => other !== measure && fits(other, noun)),
  )
  /** What the wrong nouns take instead. */
  const others = $derived(
    question.kind === 'noun'
      ? question.options.filter((option) => option !== noun)
      : [],
  )
  let chosen = $state<string | null>(null)
  const isRight = $derived(chosen === right)
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  function choose(option: string) {
    if (chosen || isDoubleTap()) return
    chosen = option
    onAnswer(option === right)
  }
  const toOption = ({ text, pinyin }: MarkedWord) => [{ text, pinyin }]
  const plain = (phrase: string) =>
    readWords(phrase).map(({ text, pinyin }) => ({ text, pinyin }))
</script>

<TrainingStep label={title}>
  <p class="heading">{title}</p>
  {#if !chosen}
    {#if !isAboutNoun}<p class="text-lg">{noun.meaning}</p>{/if}
    <GapSentence {groups} gap={isAboutNoun ? 2 : 1} />
  {:else}
    <AnswerBox
      {isRight}
      note={isRight ? undefined : 'This is right:'}
      class="pb-3"
    >
      <GrammarSentence {marked} {words} translation={noun.meaning} />
      {#if !isRight && chosen === GENERAL}
        <p>
          People understand <span lang="zh">{GENERAL}</span>, but
          <span lang="zh">{measure.text}</span> is usual.
        </p>
      {/if}
      <MeasureWordIdea {measure} />
      {#if also.length}
        <p class="text-sm opacity-80">
          Also right:
          <span lang="zh">{joinWords(also).split('').join(', ')}</span>
        </p>
      {/if}
      {#if others.length}
        <ul class="grid gap-2 opacity-70" aria-label="The others">
          {#each others as other (other.text)}
            <li class="flex items-center gap-3">
              <GrammarPlain words={plain(phraseOf(other))} />
              <span class="min-w-0 text-sm">{other.meaning}</span>
            </li>
          {/each}
        </ul>
      {/if}
      <NewWords shown={[noun]} {words} />
    </AnswerBox>
  {/if}
  {#snippet actions()}
    <AnswerOptions
      options={question.options.map(toOption)}
      {right}
      isDone={!!chosen}
      wrong={chosen && !isRight ? [chosen] : []}
      areWords
      onChoose={choose}
    />
    <MainButton isShown={!!chosen} onclick={onNext}>{nextLabel}</MainButton>
  {/snippet}
</TrainingStep>
