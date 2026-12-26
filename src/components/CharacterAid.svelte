<!-- The memory aid of a character, written by AI for everyone. -->
<script lang="ts">
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import { characterAids } from '@/stores/character-aids'
  import SharedAnswer from './SharedAnswer.svelte'

  interface Props {
    character: CharacterDto.Output.Get
  }
  let { character }: Props = $props()
</script>

<SharedAnswer
  {character}
  answers={characterAids}
  text={characterAids.answerFor(character)}
  againLabel="Suggest another"
  deleteLabel="Delete memory aid"
/>
