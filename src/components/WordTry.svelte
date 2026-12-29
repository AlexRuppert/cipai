<!-- A small question about a word, which is not rated: before the first rating of a new one, or in practice. Created anew for each question. -->
<script lang="ts">
  import { splitAtGap } from '@/lib/characters/training'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import {
    choiceOf,
    meaningOf,
    splitExample,
    type Try,
  } from '@/lib/flashcard/introduction'
  import type { ReviewItem } from '@/lib/flashcard/review'
  import { answerKeys, shortcutKey } from '@/lib/shortcuts'
  import { getVoicePlace } from '@/lib/speech/place'
  import { readAloud } from '@/lib/speech/tts'
  import { explainChange, spokenTones } from '@/lib/tones/tones'
  import { shuffle } from '@/lib/training/certainty'
  import { withCorrections } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import { rememberChoice } from '@/stores/mix-ups'
  import AudioButton from './AudioButton.svelte'
  import AnswerBox from './AnswerBox.svelte'
  import AnswerOption from './AnswerOption.svelte'
  import EntryButton from './EntryButton.svelte'
  import MainButton from './MainButton.svelte'
  import NewCharacters from './NewCharacters.svelte'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import ToneContour from './ToneContour.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    item: ReviewItem
    question: Try
    /** Asked before the word was ever shown. A wrong one does not come back. */
    isGuess?: boolean
    /** Says that nothing here counts for the schedule. */
    isPractice?: boolean
    isDisabled?: boolean
    onNext: (isRight: boolean) => void
    /** Offers to say that the word is known. */
    onKnown?: () => void
  }
  let {
    item,
    question,
    isGuess = false,
    isPractice = false,
    isDisabled = false,
    onNext,
    onKnown,
  }: Props = $props()

  const phrase = $derived(
    withExplanation(withCorrections(item.flashcard.phrase)),
  )
  // svelte-ignore state_referenced_locally -- one component per question
  const right =
    question.kind === 'build'
      ? question.parts
      : question.kind === 'order'
        ? [...question.right]
        : [question.right]
  // svelte-ignore state_referenced_locally
  const options = shuffle([...right, ...question.wrong])
  let chosen = $state.raw<string[]>([])
  /** The last choice is the answer, so that nothing has to be confirmed. */
  const isDone = $derived(chosen.length === right.length)
  const isInPlace = (option: string) =>
    question.kind !== 'order' ||
    chosen.indexOf(option) === right.indexOf(option)
  const isRight = $derived(
    isDone && chosen.every((c) => right.includes(c) && isInPlace(c)),
  )
  /** About a character of the word. */
  const isAboutShape = $derived(
    question.kind === 'build' || question.kind === 'find',
  )
  /** The answers are words in Hanzi. */
  const isAboutWord = $derived(
    question.kind === 'word' ||
      question.kind === 'hear' ||
      question.kind === 'gap',
  )
  const isTile = $derived(isAboutShape || question.kind === 'order')
  const sentence = $derived(
    question.kind === 'gap' ? splitExample(phrase) : null,
  )
  /** The character that was asked for, with what it is made of. */
  const asked = $derived(
    isAboutShape
      ? (item.introduction?.characters ?? []).filter(
          ({ char, parts }) => char === question.right && parts.length > 0,
        )
      : [],
  )
  const tones = $derived(spokenTones(phrase))
  const meaning = $derived(meaningOf(phrase))
  const change = $derived(explainChange(phrase))
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  const TITLES: Record<Try['kind'], string> = {
    meaning: 'What does it mean?',
    build: 'Which parts make the missing character?',
    find: 'Which character is missing?',
    tones: 'Which tones does it have?',
    word: 'Which word is it?',
    hear: 'Which word do you hear?',
    order: 'Put the word together.',
    gap: 'Which word is missing?',
  }
  const title = $derived(
    isGuess ? 'What could it mean?' : TITLES[question.kind],
  )
  /** The sound gives nothing away. */
  const canHearFirst = $derived(
    question.kind === 'meaning' || question.kind === 'hear',
  )
  const place = getVoicePlace('words')
  const play = () =>
    readAloud({ text: phrase.charText, pinyin: phrase.pinyinText, place })
  // Safari may ignore this until the first tap; the button always works
  // svelte-ignore state_referenced_locally
  if (question.kind === 'meaning' || question.kind === 'hear') play()

  function choose(option: string) {
    if (isDone) return
    if (chosen.includes(option)) {
      chosen = chosen.filter((c) => c !== option)
      return
    }
    // several parts are chosen quickly one after the other
    if (!chosen.length && isDoubleTap()) return
    chosen = [...chosen, option]
    if (isDone && !canHearFirst) play()
    // nobody can know a word that was never shown
    const choice = isGuess ? null : choiceOf(item, question, option)
    if (choice) rememberChoice(choice)
  }

  function goOn() {
    if (isDone && !isDisabled) onNext(isRight)
  }

  const handleAnswerKey = answerKeys(goOn, (index) => {
    const option = options[index]
    if (option) choose(option)
  })

  function handleKey(event: KeyboardEvent) {
    if ((isDone || canHearFirst) && shortcutKey(event)?.toLowerCase() === 'p')
      play()
    else handleAnswerKey(event)
  }
</script>

<svelte:window onkeydown={handleKey} />

{#snippet pinyinAndMeaning()}
  <p class="text-center">
    <span class="text-lg text-secondary-300">
      {convertPinyinToToneMarks(phrase.pinyinText)}
    </span>
    <span class="line-clamp-2">{meaning}</span>
  </p>
{/snippet}

<TrainingStep label={title}>
  <p class="text-center text-sm opacity-70">
    {title}
    {#if question.kind === 'build'}Choose {right.length}.{/if}
  </p>
  {#if isAboutShape}
    <p class="flex flex-wrap justify-center gap-1 text-5xl" lang="zh">
      {#each splitAtGap(phrase, question.right) as part}
        {#if part || isDone}
          <span class={[!part && 'text-primary-300']}>
            {part ?? question.right}
          </span>
        {:else}
          <span
            class="size-[1.1em] rounded-lg border-2 border-dashed border-surface-400"
            role="img"
            aria-label="missing"
          ></span>
        {/if}
      {/each}
    </p>
    {@render pinyinAndMeaning()}
  {:else if question.kind === 'order'}
    <p class="flex justify-center gap-1 text-5xl" lang="zh">
      {#each right as _, place}
        <span
          class={[
            'flex size-[1.2em] items-center justify-center rounded-lg border-2',
            chosen[place]
              ? 'border-transparent'
              : 'border-dashed border-surface-400',
          ]}
          role={chosen[place] ? undefined : 'img'}
          aria-label={chosen[place] ? undefined : 'missing'}
        >
          {chosen[place] ?? ''}
        </span>
      {/each}
    </p>
    {@render pinyinAndMeaning()}
  {:else if question.kind === 'word'}
    <p class="line-clamp-3 py-2 text-center text-xl">{meaning}</p>
  {:else if question.kind === 'hear'}
    <AudioButton onPlay={play} />
  {:else if sentence}
    <p class="text-2xl leading-relaxed" lang="zh">
      {sentence[0]}{#if isDone}<span class="text-primary-300">
          {phrase.charText}
        </span>{:else}<span
          class="mx-1 inline-block h-[1.2em] w-[2.2em] rounded-lg border-2 border-dashed border-surface-400 align-middle"
          role="img"
          aria-label="missing"
        ></span>{/if}{sentence[1]}
    </p>
    {#if isDone && phrase.example?.translation}
      <p class="animate-rise-in text-sm opacity-80">
        {phrase.example.translation}
      </p>
    {/if}
  {:else}
    <div class="flex items-center justify-center gap-1">
      <p class="text-center text-5xl" lang="zh">{phrase.charText}</p>
      {#if question.kind === 'meaning'}
        <ReadButton charText={phrase.charText} pinyinText={phrase.pinyinText} />
      {/if}
    </div>
  {/if}

  {#if isDone}
    <AnswerBox
      {isRight}
      note={isRight || isGuess ? undefined : 'It comes back in a moment.'}
    >
      {#snippet corner()}
        <!-- so that a word of four characters keeps its line -->
        <EntryButton {phrase} class="absolute! top-0 right-4" />
      {/snippet}
      <div class="flex items-center gap-3">
        <TextDisplay
          class="min-w-0 cursor-pointer text-3xl"
          charText={phrase.charText}
          pinyinText={phrase.pinyinText}
          characterViewOptions={{ showColor: true, showPinyin: true }}
        />
        {#if tones}<ToneContour {tones} class="h-8 shrink-0" />{/if}
        <ReadButton
          class="ml-auto"
          charText={phrase.charText}
          pinyinText={phrase.pinyinText}
        />
      </div>
      <p class="line-clamp-2 text-sm">{meaning}</p>
      {#if question.kind === 'tones' && change}
        <p class="text-sm opacity-80">{change}</p>
      {/if}
      {#if asked.length}<NewCharacters characters={asked} />{/if}
    </AnswerBox>
  {/if}

  {#snippet actions()}
    {#if isPractice}
      <p class="px-2 text-center text-sm opacity-70">
        Practice only: your schedule stays the same
      </p>
    {/if}
    <div
      class={[
        'grid w-full max-w-sm gap-2',
        (question.kind === 'tones' || isAboutWord) && 'grid-cols-2',
        question.kind === 'find' && 'grid-cols-4',
        (question.kind === 'build' || question.kind === 'order') &&
          'grid-cols-3',
      ]}
    >
      {#each options as option (option)}
        {const isChosen = $derived(chosen.includes(option))}
        {const isGood = $derived(
          isDone && right.includes(option) && (!isChosen || isInPlace(option)),
        )}
        {const isBad = $derived(isDone && isChosen && !isGood)}
        <AnswerOption
          class={[
            'justify-center px-7 py-2',
            isTile
              ? 'h-16 text-3xl'
              : isAboutWord
                ? 'min-h-14 text-2xl'
                : 'min-h-13',
            question.kind === 'tones' && 'text-lg',
          ]}
          state={isGood
            ? 'right'
            : isBad
              ? 'wrong'
              : isChosen
                ? 'chosen'
                : null}
          isPressed={right.length > 1 ? isChosen : undefined}
          isOver={isDone}
          isDimmed={isDone}
          onclick={() => choose(option)}
        >
          <span
            class={[!isTile && 'line-clamp-2']}
            lang={isTile || isAboutWord ? 'zh' : undefined}
          >
            {option}
          </span>
        </AnswerOption>
      {/each}
    </div>
    {#if onKnown && !isDone}
      <MainButton isSecond onclick={onKnown}>I know this</MainButton>
    {:else}
      <MainButton isShown={isDone} onclick={goOn}>
        {isGuess ? 'Show me more' : 'Next'}
      </MainButton>
    {/if}
  {/snippet}
</TrainingStep>
