<!-- Mixed practice with words to choose from: a gap, two similar words, a riddle, or replies. Created anew for each question. -->
<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { groupWords, joinWords, readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    optionsOf,
    rightOf,
    textOf,
    type ChoiceQuestion,
  } from '@/lib/mixed-practice/round'
  import { answerKeys } from '@/lib/shortcuts'
  import { rememberChoice } from '@/stores/mix-ups'
  import { untrack } from 'svelte'
  import AnswerOptions from './AnswerOptions.svelte'
  import GapSentence from './GapSentence.svelte'
  import GrammarPlain from './GrammarPlain.svelte'
  import MixedAnswer from './MixedAnswer.svelte'
  import MainButton from './MainButton.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: ChoiceQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    onRemove: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext, onRemove }: Props =
    $props()

  const TITLES = {
    gap: 'Which word is missing?',
    duel: 'Which of the two fits?',
    riddle: 'What is it?',
    reply: 'Which reply fits?',
  }
  const options = untrack(() => optionsOf(question))
  const right = $derived(textOf(rightOf(question)))
  const clues = $derived(question.kind === 'riddle' ? question.clues : [])
  let shownClues = $state<number>(1)
  let wrong = $state.raw<string[]>([])
  let isDone = $state<boolean>(false)
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  const hasMoreClues = $derived(shownClues < clues.length)
  const groups = $derived(
    question.kind === 'gap' || question.kind === 'duel'
      ? groupWords(readWords(question.sentence))
      : [],
  )

  function choose(text: string) {
    if (isDone || wrong.includes(text) || isDoubleTap()) return
    if (text !== right) {
      wrong = [...wrong, text]
      // a wrong guess in a riddle costs the point, but not the fun of solving it
      if (hasMoreClues) {
        shownClues += 1
        return
      }
    }
    isDone = true
    onAnswer(!wrong.length)
  }

  /** Only now, because the answer to a question that is removed does not count. */
  function goOn() {
    if (question.kind !== 'reply') {
      const offered = options.map(joinWords)
      for (const chosen of wrong.length ? wrong : [right])
        rememberChoice({ asked: right, chosen, offered })
    }
    onNext()
  }

  function showClue() {
    if (!isDoubleTap()) shownClues += 1
  }

  const handleKey = answerKeys(
    () => {
      if (isDone) goOn()
      else if (hasMoreClues) showClue()
    },
    (index) => {
      const option = options[index]
      if (option) choose(joinWords(option))
    },
  )
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep label={TITLES[question.kind]}>
  <p class="heading">{TITLES[question.kind]}</p>
  {#if isDone}
    <MixedAnswer
      {question}
      isRight={!wrong.length}
      chosen={wrong}
      {words}
      {onRemove}
    />
  {:else if question.kind === 'riddle'}
    <ol class="grid gap-4" aria-live="polite">
      {#each clues.slice(0, shownClues) as { zh }}
        <li class="animate-rise-in"><GrammarPlain words={readWords(zh)} /></li>
      {/each}
    </ol>
  {:else if question.kind === 'reply'}
    <!-- as in a chat -->
    <p
      class="max-w-9/10 justify-self-start rounded-lg rounded-bl-none bg-surface-500/20 px-3.5 py-2.5"
    >
      <GrammarPlain words={readWords(question.sentence)} />
    </p>
  {:else}
    {#if question.kind === 'gap'}
      <p class="text-lg">{question.en}</p>
    {/if}
    <GapSentence
      {groups}
      gap={groups.findIndex((group) => joinWords(group.words) === right)}
    />
  {/if}
  {#snippet actions()}
    <AnswerOptions
      {options}
      {right}
      {isDone}
      {wrong}
      areWords={question.kind !== 'reply'}
      onChoose={choose}
    />
    {#if hasMoreClues && !isDone}
      <MainButton isSecond onclick={showClue}>Next clue</MainButton>
    {:else}
      <MainButton isShown={isDone} onclick={goOn}>{nextLabel}</MainButton>
    {/if}
  {/snippet}
</TrainingStep>
