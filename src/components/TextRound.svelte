<!-- A round about the open text, from the sentences that AI prepared. It changes no schedule. -->
<script lang="ts">
  import {
    isInOrder,
    planTextRound,
    type TextQuestion,
  } from '@/lib/reader/after-reading'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { hasChineseVoice, readAloud, stopReading } from '@/lib/speech/tts'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { untrack } from 'svelte'
  import AnswerBox from './AnswerBox.svelte'
  import AnswerOptions from './AnswerOptions.svelte'
  import GapSentence from './GapSentence.svelte'
  import HearSentence from './HearSentence.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import MainButton from './MainButton.svelte'
  import ReadButton from './ReadButton.svelte'
  import RoundResult from './RoundResult.svelte'
  import SentenceParts from './SentenceParts.svelte'
  import TileOrder from './TileOrder.svelte'
  import TrainingHeader from './TrainingHeader.svelte'
  import TrainingStep from './TrainingStep.svelte'

  type Question = TextQuestion<ReaderDto.Word>

  interface Props {
    loaded: LoadedText
    onLeave: () => void
  }
  let { loaded, onLeave }: Props = $props()

  let round = $state.raw<Question[]>([])
  let position = $state<number>(0)
  let missed = $state.raw<Question[]>([])
  /** Of a gap. */
  let chosen = $state<string | null>(null)
  const current = $derived(round[position])
  const nextLabel = $derived(position + 1 < round.length ? 'Next' : 'Finish')
  /** The second tap on "Next" lands on an option when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  $effect(() => stopReading)

  async function start() {
    const canHear = await hasChineseVoice('reader')
    round = planTextRound(loaded.prepared, { canHear })
    position = 0
    missed = []
    chosen = null
  }
  untrack(start)

  function count(isRight: boolean) {
    if (!isRight) missed = [...missed, current!]
  }

  function choose(text: string) {
    if (chosen !== null || current?.kind !== 'gap' || isDoubleTap()) return
    chosen = text
    count(text === current.right)
  }

  function next() {
    stopReading()
    // so that the guard counts from here
    isDoubleTap()
    chosen = null
    position += 1
  }

  const hear = ({ text, pieces }: Question['sentence'], rate?: number) =>
    readAloud({ text, words: pieces, place: 'reader', rate })
</script>

{#snippet answerBox({ sentence }: Question, isRight: boolean)}
  <AnswerBox {isRight}>
    <SentenceParts
      parts={sentence.parts}
      pieces={sentence.pieces}
      addedKeys={loaded.addedKeys}
      onAdded={loaded.markAdded}
    />
    <div class="flex items-center gap-2">
      <p class="min-w-0 flex-1">{@render aiBadge()} {sentence.translation}</p>
      <ReadButton
        class="size-11 shrink-0"
        place="reader"
        charText={sentence.text}
        key="P"
      />
    </div>
  </AnswerBox>
{/snippet}

{#snippet missedRows()}
  {#each missed as { sentence } (sentence)}
    <li class="flex items-center gap-2 py-2 pl-3">
      <span class="min-w-0 flex-1">
        <span class="block text-lg" lang="zh">{sentence.text}</span>
        <span class="block text-sm opacity-70">{sentence.translation}</span>
      </span>
      <ReadButton
        class="size-11 shrink-0"
        place="reader"
        charText={sentence.text}
      />
    </li>
  {/each}
{/snippet}

<h1 class="sr-only">Practice the text</h1>
<TrainingHeader
  done={position}
  total={round.length}
  leaveLabel="Back to the text"
  {onLeave}
/>
{#if current}
  {#key current}
    {#if current.kind === 'order'}
      {const question = $derived(current)}
      <TileOrder
        label="Build what you hear"
        groups={question.groups}
        tiles={question.tiles}
        isRightOrder={(placed) => isInOrder(question, placed)}
        {nextLabel}
        onAnswer={count}
        onNext={next}
      >
        {#snippet children(isRight)}
          <p class="heading">Build what you hear</p>
          {#if isRight === null}
            <HearSentence onHear={(rate) => hear(question.sentence, rate)} />
          {/if}
        {/snippet}
        {#snippet answer(isRight)}{@render answerBox(
            question,
            isRight,
          )}{/snippet}
      </TileOrder>
    {:else}
      <TrainingStep label="Which word is missing?">
        <p class="heading">Which word is missing?</p>
        {#if chosen === null}
          <p class="text-lg">{current.sentence.translation}</p>
          <GapSentence groups={current.groups} gap={current.gap} />
        {:else}
          {@render answerBox(current, chosen === current.right)}
        {/if}
        {#snippet actions()}
          {#if current.kind === 'gap'}
            <AnswerOptions
              options={current.options.map((option) => [option])}
              right={current.right}
              isDone={chosen !== null}
              wrong={chosen === null || chosen === current.right
                ? []
                : [chosen]}
              areWords
              onChoose={choose}
            />
          {/if}
          <MainButton isShown={chosen !== null} onclick={next}>
            {nextLabel}
          </MainButton>
        {/snippet}
      </TrainingStep>
    {/if}
  {/key}
{:else if round.length}
  <RoundResult
    right={round.length - missed.length}
    total={round.length}
    rows={missed.length ? missedRows : undefined}
  >
    {#snippet actions()}
      <MainButton isSecond onclick={start}>Another round</MainButton>
      <MainButton onclick={onLeave}>Back to the text</MainButton>
    {/snippet}
  </RoundResult>
{/if}
