<!-- The characters of a word that the user has never met: what they are made of, and a picture to remember them. -->
<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { canHaveAid } from '@/lib/characters/parts'
  import type { Introduction } from '@/lib/flashcard/introduction'
  import { findReading } from '@/lib/suggestions/shared-characters'
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { characterAids } from '@/stores/character-aids'
  import { editNote, noteOf } from '@/stores/notes'
  import Lightbulb from '@lucide/svelte/icons/lightbulb'
  import CharacterAid from './CharacterAid.svelte'
  import SharedAnswerButton from './SharedAnswerButton.svelte'
  import TextDisplay from './TextDisplay.svelte'

  interface Props {
    characters: Introduction['characters']
    /** For the button that adds a note. Without it, there is no heading either. */
    flashcard?: FlashcardDto.Output.Get
  }
  let { characters, flashcard }: Props = $props()

  /** For the memory aids. The parts are there without them. */
  let entries = $state.raw<CharacterDto.Output.Get[]>([])
  async function loadEntries() {
    entries =
      (await LocalDictionaryApi.getCharacters(
        characters.map(({ char }) => char),
      )) ?? []
  }
  loadEntries()
</script>

<section class="mt-1 border-t border-surface-500/20 pt-2 text-sm">
  {#if flashcard}
    <div class="flex items-center justify-between gap-2">
      <h3 class="heading text-sm">
        New {characters.length === 1 ? 'character' : 'characters'}
      </h3>
      {#if !noteOf(flashcard)}
        <button
          type="button"
          class="-mr-2 flex h-11 items-center gap-1.5 px-2 text-amber-200/80"
          aria-haspopup="dialog"
          onclick={() => editNote(flashcard)}
        >
          <Lightbulb class="size-4" />
          Own note
        </button>
      {/if}
    </div>
  {/if}
  <ul class="grid gap-2">
    {#each characters as { char, pinyin, parts } (char)}
      {const entry = $derived(
        findReading(
          entries.filter((found) => found.char === char),
          pinyin,
        ),
      )}
      <li>
        <div class="flex items-center gap-3">
          <TextDisplay
            class="shrink-0 cursor-pointer text-2xl"
            charText={char}
            pinyinText={pinyin}
            characterViewOptions={{ showColor: true, showPinyin: false }}
          />
          <p class="min-w-0 grow">
            {#each parts as part, index (part.char)}
              {index ? ' + ' : ''}<span class="text-lg" lang="zh">
                {part.char}
              </span>
              {part.definition}
            {/each}
          </p>
          {#if entry && canHaveAid(entry) && !characterAids.answerFor(entry)}
            <SharedAnswerButton
              label="Memory aid"
              character={entry}
              answers={characterAids}
            />
          {/if}
        </div>
        {#if entry}<CharacterAid character={entry} />{/if}
      </li>
    {/each}
  </ul>
</section>
