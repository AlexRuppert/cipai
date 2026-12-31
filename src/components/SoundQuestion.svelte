<!-- Which of two words was heard, which differ in one sound. Created anew for each question. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { findContrast, nameOfContrast } from '@/lib/listening/contrasts'
  import { digitKey } from '@/lib/shortcuts'
  import { readAloud } from '@/lib/speech/tts'
  import { isBeginner } from '@/lib/training/rounds'
  import type { ListeningDto } from '@/server/api/listening/listening.schema'
  import { listeningProgress } from '@/stores/listening'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import AnswerBox from './AnswerBox.svelte'
  import AnswerOption from './AnswerOption.svelte'
  import Disclosure from './Disclosure.svelte'
  import HearAgain from './HearAgain.svelte'
  import ItemReason from './ItemReason.svelte'
  import MainButton from './MainButton.svelte'
  import TrainingStep from './TrainingStep.svelte'
  import VoiceHelp from './VoiceHelp.svelte'

  interface Props {
    pair: ListeningDto.Pair
    /** Which of the two is heard. */
    asked: 0 | 1
    reason: string
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { pair, asked, reason, nextLabel, onAnswer, onNext }: Props = $props()

  const right = $derived(pair.words[asked])
  const progress = listeningProgress.sounds
  let chosen = $state<number | null>(null)
  const isRight = $derived(chosen === asked)
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  function choose(index: number) {
    // later, a tap plays the word, to go back and forth between them
    if (chosen !== null)
      return readAloud({ text: pair.words[index]!.charText, place: 'tones' })
    if (isDoubleTap()) return
    chosen = index
    onAnswer(index === asked)
  }
</script>

<TrainingStep label="Which word do you hear?">
  {#if chosen === null}
    <p class="pt-4 text-center opacity-80">Which word do you hear?</p>
    {#if isBeginner(progress.training)}
      <Disclosure class="text-sm">
        {#snippet summary()}Nothing to hear?{/snippet}
        <div class="pr-2 pb-2"><VoiceHelp /></div>
      </Disclosure>
    {/if}
  {:else}
    <AnswerBox {isRight} note={nameOfContrast(pair.contrast)}>
      <p>
        <span class="text-2xl" lang="zh">{right.charText}</span>
        {convertPinyinToToneMarks(right.pinyinText)}
      </p>
      <p class="line-clamp-2 text-sm opacity-80">
        {right.definitions.join(' / ')}
      </p>
      <p class="text-sm">{findContrast(pair.contrast)?.hint}</p>
      <p class="text-sm opacity-70">Tap the words below to compare them.</p>
      <ItemReason item={pair.contrast} {reason} {progress} />
    </AnswerBox>
  {/if}
  {#snippet actions()}
    <HearAgain text={right.charText} isMainKeyFree={chosen === null} />
    <div class="grid w-full max-w-sm grid-cols-2 gap-2">
      {#each pair.words as word, index (word.id)}
        <AnswerOption
          key={digitKey(index)}
          class="min-h-20 min-w-0 flex-col justify-center gap-0.5 px-2"
          state={chosen === null
            ? null
            : index === asked
              ? 'right'
              : index === chosen
                ? 'wrong'
                : null}
          onclick={() => choose(index)}
        >
          <span class="text-xl">
            {convertPinyinToToneMarks(word.pinyinText)}
          </span>
          <span class="flex items-center gap-1.5 opacity-70">
            {#if chosen !== null}<Volume2 class="size-4" />{/if}
            <span lang="zh">{word.charText}</span>
          </span>
        </AnswerOption>
      {/each}
    </div>
    <MainButton isShown={chosen !== null} onclick={onNext}>
      {nextLabel}
    </MainButton>
  {/snippet}
</TrainingStep>
