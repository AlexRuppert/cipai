<!-- One of four characters to choose. Created anew for each question. -->
<script lang="ts">
  import { splitAtGap, type TrainingWord } from '@/lib/characters/training'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { answerKeys } from '@/lib/shortcuts'
  import { rememberChoice } from '@/stores/mix-ups'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import AnswerBox from './AnswerBox.svelte'
  import AnswerOption from './AnswerOption.svelte'
  import CharacterAnswer from './CharacterAnswer.svelte'
  import MainButton from './MainButton.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: Extract<CharactersDto.Question, { options: string[] }>
    words: ReadonlyMap<number, TrainingWord>
    glosses: ReadonlyMap<string, CharactersDto.Gloss>
    /** Why it is asked. */
    reason: string
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { question, words, glosses, reason, nextLabel, onAnswer, onNext }: Props =
    $props()

  const char = $derived(question.character.char)
  const right = $derived(question.kind === 'sound' ? question.pinyin : char)
  const label = (option: string) =>
    question.kind === 'sound'
      ? (convertPinyinToToneMarks(option) ?? option)
      : option
  let chosen = $state<string | null>(null)
  const mistaken = $derived(
    chosen && chosen !== right ? glosses.get(chosen) : undefined,
  )
  /** From a word the user has, as the main meaning may be another one: 经 in 已经. */
  const example = $derived(
    question.kind === 'lookalikes'
      ? question.reading.wordIds
          .flatMap((id) => words.get(id) ?? [])
          .find(({ charText }) => charText !== right)
      : undefined,
  )
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  function choose(option: string) {
    if (chosen || isDoubleTap()) return
    chosen = option
    onAnswer(option === right)
    if (question.kind !== 'sound')
      rememberChoice({
        asked: right,
        chosen: option,
        offered: question.options,
      })
  }

  const handleKey = answerKeys(
    () => chosen && onNext(),
    (index) => {
      const option = question.options[index]
      if (option) choose(option)
    },
  )
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep
  label={question.kind === 'sound'
    ? 'How is it read?'
    : 'Which character is right?'}
>
  <p class="text-center text-xs opacity-60">{reason}</p>
  {#if question.kind === 'gap'}
    <p class="text-center text-sm opacity-70">Which character is missing?</p>
    <p class="flex justify-center gap-1 text-5xl" lang="zh">
      {#each splitAtGap(question.word, right) as part}
        {#if part || chosen}
          <span class={[!part && 'text-primary-300']}>{part ?? right}</span>
        {:else}
          <span
            class="size-[1.1em] rounded-lg border-2 border-dashed border-surface-400"
            role="img"
            aria-label="missing"
          ></span>
        {/if}
      {/each}
    </p>
    <p class="line-clamp-2 text-center">
      {question.word.definitions.join(' / ')}
    </p>
  {:else if question.kind === 'sound'}
    {const { part, relative } = $derived(question)}
    <p class="text-center text-sm opacity-70">How is it read?</p>
    <p class="text-center text-6xl" lang="zh">{char}</p>
    <p class="text-center">
      <span class="opacity-70">It contains</span>
      <span class="text-xl" lang="zh">{part.char}</span>
      {#if relative.char === part.char}
        {convertPinyinToToneMarks(relative.pinyin)}
      {:else}
        <span class="opacity-70">as in</span>
        <span class="text-xl" lang="zh">{relative.char}</span>
        {convertPinyinToToneMarks(relative.pinyin)}
      {/if}
    </p>
  {:else}
    <p class="text-center text-sm opacity-70">
      They look alike. Which one is it?
    </p>
    <p class="text-center text-3xl text-secondary-300">
      {convertPinyinToToneMarks(question.reading.pinyin)}
    </p>
    <p class="line-clamp-2 text-center">
      {question.reading.definitions.join(' / ')}
    </p>
    {#if example}
      <!-- without Hanzi, which would be the answer -->
      <p class="line-clamp-1 text-center text-sm opacity-70">
        as in {convertPinyinToToneMarks(example.pinyinText)}, {example
          .definitions[0]}
      </p>
    {/if}
  {/if}

  {#if chosen}
    <AnswerBox
      isRight={chosen === right}
      note={chosen === right ? undefined : `It was ${label(right)}`}
    >
      {#if mistaken}
        <p class="text-sm">
          You chose <span class="text-base" lang="zh">{mistaken.char}</span>
          {convertPinyinToToneMarks(mistaken.pinyin)}:
          {mistaken.definitions.join(' / ')}
        </p>
      {/if}
      {#if question.kind === 'lookalikes' && question.clues.length}
        <p class="flex flex-wrap gap-x-4 text-sm">
          {#each question.clues as clue (clue.char)}
            <span>
              <span class="text-base" lang="zh">{clue.char}</span>
              <span class="opacity-70">has</span>
              <span class="text-base" lang="zh">{clue.part}</span>
              {clue.meaning}
            </span>
          {/each}
        </p>
      {/if}
      <CharacterAnswer character={question.character} {words} />
    </AnswerBox>
  {/if}
  {#snippet actions()}
    <div class="grid w-full max-w-sm grid-cols-4 gap-2">
      {#each question.options as option (option)}
        {const isRight = $derived(!!chosen && option === right)}
        {const isWrong = $derived(option === chosen && option !== right)}
        <AnswerOption
          class={[
            'h-20 justify-center',
            question.kind === 'sound' ? 'text-lg' : 'text-4xl',
          ]}
          state={isRight ? 'right' : isWrong ? 'wrong' : null}
          isOver={!!chosen}
          isDimmed={!!chosen}
          onclick={() => choose(option)}
        >
          <span lang={question.kind === 'sound' ? undefined : 'zh'}>
            {label(option)}
          </span>
        </AnswerOption>
      {/each}
    </div>
    <MainButton isShown={!!chosen} onclick={onNext}>{nextLabel}</MainButton>
  {/snippet}
</TrainingStep>
