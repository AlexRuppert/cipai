<!-- A number to hear and to type. Created anew for each question. -->
<script lang="ts">
  import {
    compareNumber,
    describeMistakes,
  } from '@/lib/listening/compare-number'
  import {
    isRightNumber,
    KIND_NAMES,
    type SpokenNumber,
  } from '@/lib/listening/numbers'
  import { isBeginner } from '@/lib/training/rounds'
  import { listeningProgress } from '@/stores/listening'
  import AnswerBox from './AnswerBox.svelte'
  import Disclosure from './Disclosure.svelte'
  import HearAgain from './HearAgain.svelte'
  import ItemReason from './ItemReason.svelte'
  import MainButton from './MainButton.svelte'
  import NumberComparison from './NumberComparison.svelte'
  import NumberPad from './NumberPad.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import TrainingStep from './TrainingStep.svelte'
  import VoiceHelp from './VoiceHelp.svelte'

  interface Props {
    number: SpokenNumber
    /** For its voice. */
    draw: number
    reason: string
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { number, draw, reason, nextLabel, onAnswer, onNext }: Props = $props()

  const MAX_LENGTH = 12
  const kind = $derived(KIND_NAMES[number.kind])
  const progress = listeningProgress.hear.numbers
  let typed = $state('')
  let isAnswered = $state<boolean>(false)
  const isRight = $derived(isRightNumber(typed, number))
  const columns = $derived(compareNumber(typed, number))
  /** Large numbers are easier to check in groups. */
  const shownTyped = $derived(
    kind.separator || number.kind === 'phone'
      ? typed
      : typed.replace(/\B(?=(\d{3})+$)/g, ','),
  )

  function check() {
    isAnswered = true
    onAnswer(isRight)
  }
</script>

<TrainingStep label="Which number do you hear?">
  {#if isAnswered}
    <AnswerBox
      {isRight}
      note={isRight ? number.shown : describeMistakes(columns)}
    >
      {#if !isRight}<NumberComparison {columns} label="You typed" />{/if}
      <TextDisplay
        class="cursor-pointer text-2xl"
        charText={number.charText}
        pinyinText={number.pinyinText}
        characterViewOptions={{ showColor: true, showPinyin: true }}
      />
      {#if number.hint}<p class="text-sm">{number.hint}</p>{/if}
      <ItemReason item={number.kind} {reason} {progress} />
    </AnswerBox>
  {:else}
    <p class="pt-2 text-center text-sm opacity-70">{kind.name}</p>
    <p
      class={[
        'text-center text-4xl tabular-nums',
        !typed && 'text-2xl/10 opacity-40',
      ]}
      aria-live="polite"
    >
      {shownTyped || kind.format}
    </p>
    {#if isBeginner(progress.training)}
      <Disclosure class="text-sm">
        {#snippet summary()}Nothing to hear?{/snippet}
        <div class="pr-2 pb-2"><VoiceHelp /></div>
      </Disclosure>
    {/if}
  {/if}
  {#snippet actions()}
    {#if !isAnswered}
      <NumberPad
        bind:value={typed}
        separator={kind.separator}
        maxLength={MAX_LENGTH}
        isDisabled={false}
      />
    {/if}
    <div class="flex w-full max-w-sm items-center gap-3">
      <HearAgain
        word={number}
        {draw}
        isMainKeyFree={!isAnswered && !typed}
        isSmall
      />
      <div class="min-w-0 flex-1">
        {#if isAnswered}
          <MainButton onclick={onNext}>{nextLabel}</MainButton>
        {:else}
          <MainButton isDisabled={!typed} onclick={check}>Check</MainButton>
        {/if}
      </div>
    </div>
  {/snippet}
</TrainingStep>
