<!-- A question about a common part of characters. Created anew for each question. -->
<script lang="ts">
  import type { PartQuestion } from '@/lib/characters/part-training'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { answerKeys } from '@/lib/shortcuts'
  import AnswerBox from './AnswerBox.svelte'
  import AnswerOption from './AnswerOption.svelte'
  import MainButton from './MainButton.svelte'
  import PartExamples from './PartExamples.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: PartQuestion
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { question, nextLabel, onAnswer, onNext }: Props = $props()

  const { part, right } = $derived(question)
  const isAboutMeaning = $derived(question.kind === 'meaning')
  const options = $derived(
    question.kind === 'meaning'
      ? question.options
      : question.options.map(({ char }) => char),
  )
  let chosen = $state<string | null>(null)
  const isRight = $derived(chosen === right)
  const title = $derived(
    isAboutMeaning
      ? 'What does this part mean?'
      : 'Which character has to do with this?',
  )
  /** The characters to choose from, which the answer explains. */
  const characters = $derived(
    question.kind === 'character' ? question.options : [],
  )
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  function choose(option: string) {
    if (chosen || isDoubleTap()) return
    chosen = option
    onAnswer(option === right)
  }

  const handleKey = answerKeys(
    () => chosen && onNext(),
    (index) => {
      const option = options[index]
      if (option) choose(option)
    },
  )
</script>

<svelte:window onkeydown={handleKey} />

<TrainingStep label={title}>
  <p class="text-center text-sm opacity-70">{title}</p>
  {#if isAboutMeaning}
    <p class="text-center text-7xl leading-tight" lang="zh">{part.char}</p>
  {:else}
    <p class="text-center text-3xl">{part.meaning}</p>
  {/if}

  {#if chosen}
    <AnswerBox {isRight} note={isRight ? undefined : `It was ${right}`}>
      <p>
        <span class="text-2xl" lang="zh">{part.char}</span>
        {part.meaning}
      </p>
      {#if characters.length}
        <ul class="grid gap-1 text-sm">
          {#each characters as { char, pinyin, meaning } (char)}
            <li class={['truncate', char !== right && 'opacity-60']}>
              <span class="text-xl" lang="zh">{char}</span>
              {convertPinyinToToneMarks(pinyin)}
              {meaning}
            </li>
          {/each}
        </ul>
      {:else}
        <PartExamples {part} examples={question.examples} />
      {/if}
    </AnswerBox>
  {/if}
  {#snippet actions()}
    <div
      class={[
        'grid w-full max-w-sm gap-2',
        isAboutMeaning ? 'grid-cols-2' : 'grid-cols-4',
      ]}
    >
      {#each options as option (option)}
        <AnswerOption
          class={[
            'justify-center',
            isAboutMeaning ? 'min-h-14 px-3' : 'h-20 text-4xl',
          ]}
          state={chosen && option === right
            ? 'right'
            : option === chosen
              ? 'wrong'
              : null}
          isOver={!!chosen}
          isDimmed={!!chosen}
          onclick={() => choose(option)}
        >
          <span lang={isAboutMeaning ? undefined : 'zh'}>{option}</span>
        </AnswerOption>
      {/each}
    </div>
    <MainButton isShown={!!chosen} onclick={onNext}>{nextLabel}</MainButton>
  {/snippet}
</TrainingStep>
