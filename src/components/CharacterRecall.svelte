<!-- One character to recall. Created anew for each question. -->
<script lang="ts">
  import type { TrainingWord } from '@/lib/characters/training'
  import { scrollToShow, takeFocus } from '@/lib/focus'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import CharacterAnswer from './CharacterAnswer.svelte'
  import StepButtons from './StepButtons.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    character: CharactersDto.Character
    words: ReadonlyMap<number, TrainingWord>
    /** Why it is asked. */
    reason: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { character, words, reason, onAnswer, onNext }: Props = $props()

  let isRevealed = $state<boolean>(false)

  function answer(isRight: boolean) {
    onAnswer(isRight)
    onNext()
  }
</script>

<TrainingStep label="Do you know this character?">
  <p class="text-center text-xs opacity-60">{reason}</p>
  <p class="text-center text-sm opacity-70">
    How is it read, and what does it mean? One reading is enough.
  </p>
  <p class="text-center text-7xl leading-tight" lang="zh">{character.char}</p>
  {#if isRevealed}
    <section
      class="animate-rise-in rounded-lg bg-surface-500/10 p-4 outline-none"
      aria-label="Answer"
      tabindex="-1"
      {@attach takeFocus}
      {@attach scrollToShow}
    >
      <CharacterAnswer {character} {words} />
    </section>
  {/if}
  {#snippet actions()}
    {#if isRevealed}
      <StepButtons
        main="I knew it"
        onMain={() => answer(true)}
        second="Not yet"
        onSecond={() => answer(false)}
      />
    {:else}
      <StepButtons main="Show answer" onMain={() => (isRevealed = true)} />
    {/if}
  {/snippet}
</TrainingStep>
