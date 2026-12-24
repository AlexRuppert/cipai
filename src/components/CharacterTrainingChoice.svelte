<!-- Whether the training asks one character soon, or never. -->
<script lang="ts">
  import {
    characterTraining,
    switchLeftOut,
    switchSoon,
  } from '@/stores/characters'
  import TrainingChoice from './TrainingChoice.svelte'

  interface Props {
    char: string
    /** False until a word with it was reviewed. */
    canTrain: boolean
  }
  let { char, canTrain }: Props = $props()
</script>

{#if canTrain}
  <TrainingChoice
    item={char}
    choices={characterTraining.value}
    onSoon={switchSoon}
    onLeaveOut={switchLeftOut}
  />
{:else}
  <p class="text-sm opacity-70">
    Can be trained after you review a word with it.
  </p>
{/if}
