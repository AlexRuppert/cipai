<!-- Asks AI something about a character, in a row that is there anyway. -->
<script lang="ts">
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import type { SharedAnswer } from '@/stores/character-aids'
  import Sparkles from '@lucide/svelte/icons/sparkles'

  interface Props {
    label: string
    character: CharacterDto.Output.Get
    answers: SharedAnswer
  }
  let { label, character, answers }: Props = $props()

  const isLoading = $derived(!!answers.stateOf(character)?.isLoading)
</script>

<button
  type="button"
  class="-mr-2 flex h-11 shrink-0 items-center gap-1.5 px-2 text-violet-200 opacity-80 transition-opacity disabled:opacity-40"
  disabled={isLoading}
  onclick={() => answers.ask(character)}
>
  <Sparkles class="size-4" />
  {isLoading ? 'Thinking…' : label}
</button>
