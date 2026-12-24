<!-- The answer in the character training: the readings the user meets, with their words. -->
<script lang="ts">
  import type { TrainingWord } from '@/lib/characters/training'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import { characterTraining, switchLeftOut } from '@/stores/characters'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import WordLines from './WordLines.svelte'

  interface Props {
    character: CharactersDto.Character
    words: ReadonlyMap<number, TrainingWord>
  }
  let { character, words }: Props = $props()

  const WORDS_SHOWN = 2
  const isLeftOut = $derived(
    characterTraining.value.leftOut.includes(character.char),
  )
</script>

<div class="grid grid-cols-[minmax(0,1fr)] gap-3">
  {#each character.readings as { pinyin, definitions, wordIds } (pinyin)}
    <div>
      <div class="flex items-center gap-4">
        <TextDisplay
          class="shrink-0 cursor-pointer text-3xl"
          charText={character.char}
          pinyinText={pinyin}
          characterViewOptions={{ showColor: true, showPinyin: true }}
        />
        <p class="line-clamp-2 text-sm">{definitions.join(' / ')}</p>
      </div>
      <ul class="divide-y divide-surface-500/20">
        {#each wordIds
          .flatMap((id) => words.get(id) ?? [])
          .filter(({ charText }) => charText !== character.char)
          .slice(0, WORDS_SHOWN) as word (word.id)}
          <li class="flex items-center gap-3 py-1">
            <WordLines {word} />
            <ReadButton
              class="size-11 shrink-0"
              charText={word.charText}
              pinyinText={word.pinyinText}
            />
          </li>
        {/each}
      </ul>
    </div>
  {/each}
  <button
    type="button"
    class="h-11 justify-self-start text-sm text-primary-300"
    onclick={() => switchLeftOut(character.char)}
  >
    {isLeftOut ? 'Will not be asked again. Undo' : 'Do not ask again'}
  </button>
</div>
