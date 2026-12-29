<!-- Everything about one character, in a dialog. Open for as long as it exists. -->
<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { mainDefinitions } from '@/lib/characters/overview'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { findReading } from '@/lib/suggestions/shared-characters'
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import BottomSheet from './BottomSheet.svelte'
  import CharacterCard from './CharacterCard.svelte'
  import CharacterTrainingChoice from './CharacterTrainingChoice.svelte'
  import CharacterWords from './CharacterWords.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import Notice from './Notice.svelte'

  interface Props {
    char: string
    /** Those that get a card. */
    readings: string[]
    /** Those that are only mentioned, with their words. */
    others?: string[]
    /** Whether the training can ask it. Undefined if it is in none of the user's words. */
    canTrain?: boolean
    onClose: () => void
  }
  let { char, readings, others = [], canTrain, onClose }: Props = $props()

  async function load() {
    const entries = await LocalDictionaryApi.getCharacters([char])
    if (!entries) throw new Error('The character could not be loaded')
    return entries
  }

  function chooseCards(entries: CharacterDto.Output.Get[]) {
    const cards = readings.flatMap(
      (pinyin) => findReading(entries, pinyin) ?? [],
    )
    return cards.length ? cards : entries
  }
</script>

<BottomSheet title={`About ${char}`} {onClose}>
  <svelte:boundary>
    {const entries = $derived(await load())}
    <div class="grid grid-cols-[minmax(0,1fr)] gap-3">
      {#each chooseCards(entries) as character (character.id)}
        <CharacterCard {character} />
      {:else}
        <p class="text-sm" role="status">There are no details for {char}.</p>
      {/each}
      {#if others.length}
        <section class="grid grid-cols-[minmax(0,1fr)] gap-2">
          <h3 class="heading text-sm">Also read as</h3>
          {#each others as pinyin (pinyin)}
            <div
              class="card preset-filled-surface-50-950 overflow-hidden rounded-lg"
            >
              <p class="flex items-baseline gap-2 p-2">
                <span class="shrink-0 text-lg text-secondary-300">
                  {convertPinyinToToneMarks(pinyin)}
                </span>
                <span class="text-sm">
                  {mainDefinitions(
                    findReading(entries, pinyin)?.definitions ?? [],
                  ).join(' / ')}
                </span>
              </p>
              <CharacterWords {char} {pinyin} withItself />
            </div>
          {/each}
        </section>
      {/if}
    </div>
    {#snippet pending()}
      <div class="relative h-40"><LoadingBar /></div>
    {/snippet}
    {#snippet failed(_, retry)}
      <Notice
        text="The character could not be loaded."
        action="Try again"
        onAction={retry}
      />
    {/snippet}
  </svelte:boundary>
  {#snippet footer()}
    <div class="grid flex-1 gap-2">
      {#if canTrain !== undefined}
        <CharacterTrainingChoice {char} {canTrain} />
      {/if}
      <button type="button" class="btn preset-tonal h-11" onclick={onClose}>
        Close
      </button>
    </div>
  {/snippet}
</BottomSheet>
