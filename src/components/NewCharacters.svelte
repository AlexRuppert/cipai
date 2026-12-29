<!-- The characters of a word that the user has never met: what they are made of, and a picture to remember them. -->
<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { canHaveAid } from '@/lib/characters/parts'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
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
    {#each characters as { char, pinyin, roles, relatives } (char)}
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
            {#each roles as part, index}
              {index ? ' + ' : ''}<span class="text-lg" lang="zh">
                {part.char}
              </span>
              {#if part.role === 'sound'}
                <span class="text-secondary-300">
                  {convertPinyinToToneMarks(part.pinyin)}
                </span>
                <span class="text-xs opacity-60">(sound)</span>
              {:else}
                {part.definition}
                {#if part.role}
                  <span class="text-xs opacity-60">(meaning)</span>
                {/if}
              {/if}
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
        {#if relatives}
          <p class="opacity-80">
            <span class="text-xs opacity-75">
              You know <span class="text-base" lang="zh">{relatives.part}</span> from
            </span>
            {#each relatives.characters as other (other.char)}
              <span class="mr-2 inline-block whitespace-nowrap">
                <span class="text-lg" lang="zh">{other.char}</span>
                {convertPinyinToToneMarks(other.pinyin)}
              </span>
            {/each}
          </p>
        {/if}
        {#if entry}<CharacterAid character={entry} />{/if}
      </li>
    {/each}
  </ul>
</section>
