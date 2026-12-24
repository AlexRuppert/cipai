<!-- The most common characters that are in none of the user's words. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'

  interface Props {
    characters: CharactersDto.Gloss[]
    onSelect: (character: CharactersDto.Gloss) => void
  }
  let { characters, onSelect }: Props = $props()

  const FEW = 3
  let isAll = $state<boolean>(false)
</script>

<section class="grid grid-cols-[minmax(0,1fr)] gap-1">
  <h2 class="text-lg font-medium">Next most common characters</h2>
  <p class="text-sm opacity-70">
    The most frequent in Chinese books that are in none of your words yet. Tap
    one to find a word with it to add.
  </p>
  <ul class="grid gap-x-4 sm:grid-cols-2">
    {#each isAll ? characters : characters.slice(0, FEW) as character (character.char)}
      <li class="animate-rise-in min-w-0">
        <button
          type="button"
          class="flex min-h-11 w-full items-baseline gap-2 py-1 text-left"
          onclick={() => onSelect(character)}
        >
          <span class="shrink-0 text-xl" lang="zh">{character.char}</span>
          <span class="shrink-0 text-sm text-secondary-300">
            {convertPinyinToToneMarks(character.pinyin)}
          </span>
          <span class="min-w-0 truncate text-sm opacity-70">
            {character.definitions.join(' / ')}
          </span>
        </button>
      </li>
    {/each}
  </ul>
  {#if characters.length > FEW}
    <button
      type="button"
      class="h-11 justify-self-start text-sm text-primary-300"
      aria-expanded={isAll}
      onclick={() => (isAll = !isAll)}
    >
      {isAll ? 'Show fewer' : `Show ${characters.length - FEW} more`}
    </button>
  {/if}
</section>
