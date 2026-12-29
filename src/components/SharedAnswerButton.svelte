<!-- Asks AI something about a character, in a row that is there anyway. -->
<script lang="ts">
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import type { SharedAnswer } from '@/stores/character-aids'
  import AiAskButton from './AiAskButton.svelte'

  interface Props {
    label: string
    character: CharacterDto.Output.Get
    answers: SharedAnswer
  }
  let { label, character, answers }: Props = $props()
</script>

<AiAskButton
  {label}
  class="-mr-2"
  isBusy={answers.stateOf(character)?.isLoading}
  onclick={() => answers.ask(character)}
/>
