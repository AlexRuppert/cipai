<!-- The end of a round of the character training. -->
<script lang="ts">
  import { countGroups } from '@/lib/characters/training'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import { characterTraining } from '@/stores/characters'
  import CharacterGroups from './CharacterGroups.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    count: number
    missed: CharactersDto.Character[]
    /** What the next round can ask. */
    characters: CharactersDto.Trainable
    isLoading: boolean
    hasFailed: boolean
    onSelect: (character: CharactersDto.Character) => void
    onStart: () => void
  }
  let {
    count,
    missed,
    characters,
    isLoading,
    hasFailed,
    onSelect,
    onStart,
  }: Props = $props()

  const canStart = $derived(
    countGroups(characters, characterTraining.value).all > 0,
  )
</script>

<TrainingStep label="Result">
  {#if missed.length}
    <section>
      <h2 class="pb-2 text-lg font-medium">Worth another look</h2>
      <ul class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10">
        {#each missed as character (character.char)}
          {const reading = $derived(character.readings[0])}
          <li>
            <button
              type="button"
              class="flex min-h-12 w-full items-baseline gap-2 px-3 py-2 text-left"
              onclick={() => onSelect(character)}
            >
              <span class="shrink-0 text-2xl" lang="zh">{character.char}</span>
              <span class="shrink-0 text-sm text-secondary-300">
                {convertPinyinToToneMarks(reading?.pinyin ?? '')}
              </span>
              <span class="min-w-0 truncate text-sm opacity-70">
                {reading?.definitions.join(' / ')}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <p class="pt-8 text-center text-lg">
      {count === 1
        ? 'You knew the character.'
        : `You knew all ${count} characters.`}
    </p>
  {/if}
  {#snippet actions()}
    {#if hasFailed}
      <p class="text-sm" role="alert">
        The next round could not be loaded. Try again.
      </p>
    {/if}
    <CharacterGroups {characters} class="w-full max-w-sm" />
    <button
      type="button"
      class="btn preset-filled-primary-500 h-14 w-full max-w-sm rounded-full text-base"
      disabled={isLoading || !canStart}
      onclick={onStart}
    >
      Another round
    </button>
  {/snippet}
</TrainingStep>
