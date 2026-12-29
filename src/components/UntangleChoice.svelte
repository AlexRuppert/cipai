<!-- A quick question with two confused words as the answers. Created anew for each question. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { meaningOf, splitExample } from '@/lib/flashcard/introduction'
  import type {
    Pair,
    UntangleKind,
    UntangleQuestion,
  } from '@/lib/mix-ups/untangle'
  import { answerKeys } from '@/lib/shortcuts'
  import { getVoicePlace } from '@/lib/speech/place'
  import { readAloud } from '@/lib/speech/tts'
  import { rememberChoice } from '@/stores/mix-ups'
  import AnswerBox from './AnswerBox.svelte'
  import AnswerOption from './AnswerOption.svelte'
  import AudioButton from './AudioButton.svelte'
  import MainButton from './MainButton.svelte'
  import ReadButton from './ReadButton.svelte'
  import TrainingStep from './TrainingStep.svelte'
  import WordLines from './WordLines.svelte'

  interface Props {
    pair: Pair
    question: UntangleQuestion
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { pair, question, nextLabel, onAnswer, onNext }: Props = $props()

  const TITLES: Record<UntangleKind, string> = {
    word: 'Which one is it?',
    hear: 'Which one do you hear?',
    read: 'Which one is read like this?',
    gap: 'Which one is missing?',
    meaning: 'What does it mean?',
  }
  const word = $derived(pair[question.right])
  const title = $derived(TITLES[question.kind])
  const isAboutMeaning = $derived(question.kind === 'meaning')
  const sentence = $derived(question.kind === 'gap' ? splitExample(word) : null)
  let chosen = $state<0 | 1 | null>(null)
  const isDone = $derived(chosen !== null)
  const isRight = $derived(chosen === question.right)
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  const place = getVoicePlace('words')
  const play = () =>
    readAloud({ text: word.charText, pinyin: word.pinyinText, place })
  // Safari may ignore this until the first tap; the button always works
  // svelte-ignore state_referenced_locally
  if (question.kind === 'hear') play()

  function choose(option: 0 | 1) {
    if (isDone || isDoubleTap()) return
    chosen = option
    rememberChoice({
      asked: word.charText,
      chosen: pair[option].charText,
      offered: pair.map(({ charText }) => charText),
    })
    onAnswer(option === question.right)
    if (question.kind !== 'hear') play()
  }

  const handleKey = answerKeys(
    () => isDone && onNext(),
    (index) => {
      const option = question.options[index]
      if (option !== undefined) choose(option)
    },
  )
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep label={title}>
  <p class="text-center text-sm opacity-70">{title}</p>
  {#if question.kind === 'hear'}
    <AudioButton onPlay={play} />
  {:else if question.kind === 'word'}
    <p class="line-clamp-3 py-2 text-center text-xl">{meaningOf(word)}</p>
  {:else if question.kind === 'read'}
    <p class="py-2 text-center text-3xl text-secondary-300">
      {convertPinyinToToneMarks(word.pinyinText)}
    </p>
  {:else if sentence}
    <p class="text-2xl leading-relaxed" lang="zh">
      {sentence[0]}{#if isDone}<span class="text-primary-300">
          {word.charText}
        </span>{:else}<span
          class="mx-1 inline-block h-[1.2em] w-[2.2em] rounded-lg border-2 border-dashed border-surface-400 align-middle"
          role="img"
          aria-label="missing"
        ></span>{/if}{sentence[1]}
    </p>
    <p class="text-sm opacity-80">{word.example?.translation}</p>
  {:else}
    <p class="text-center text-5xl" lang="zh">{word.charText}</p>
  {/if}

  {#if isDone}
    <AnswerBox {isRight}>
      {#each [word, pair[question.right ? 0 : 1]] as shown, index (index)}
        <div class={['flex items-center gap-3', index && 'opacity-70']}>
          <WordLines word={shown} />
          <ReadButton charText={shown.charText} pinyinText={shown.pinyinText} />
        </div>
      {/each}
    </AnswerBox>
  {/if}

  {#snippet actions()}
    <div class="grid w-full max-w-sm grid-cols-2 gap-2">
      {#each question.options as option (option)}
        <AnswerOption
          class={[
            'min-h-20 justify-center px-7 py-2',
            isAboutMeaning ? '' : 'text-3xl',
          ]}
          state={isDone && option === question.right
            ? 'right'
            : option === chosen
              ? 'wrong'
              : null}
          isOver={isDone}
          isDimmed={isDone}
          onclick={() => choose(option)}
        >
          {#if isAboutMeaning}
            <span class="line-clamp-3">{meaningOf(pair[option])}</span>
          {:else}
            <span lang="zh">{pair[option].charText}</span>
          {/if}
        </AnswerOption>
      {/each}
    </div>
    <MainButton isShown={isDone} onclick={onNext}>{nextLabel}</MainButton>
  {/snippet}
</TrainingStep>
