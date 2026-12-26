<!-- How the meaning of a character runs through words, written by AI for everyone. -->
<script lang="ts">
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import { wordFamilies } from '@/stores/character-aids'
  import NamedWord from './NamedWord.svelte'
  import SharedAnswer from './SharedAnswer.svelte'

  interface Props {
    character: CharacterDto.Output.Get
  }
  let { character }: Props = $props()

  const family = $derived(wordFamilies.answerFor(character))
</script>

<!-- a new answer is open, a saved one is not -->
<SharedAnswer
  {character}
  answers={wordFamilies}
  text={family?.meaning ?? null}
  open={!!wordFamilies.stateOf(character)?.answer}
  againLabel="Ask for the word family again"
  deleteLabel="Delete word family"
>
  <ul class="pl-2" aria-label="Word family">
    {#each family?.words as word (word.charText + word.pinyinText)}
      <NamedWord {word} reason={word.literal} />
    {/each}
  </ul>
</SharedAnswer>
