<!-- Asks AI for the memory aid of a character, in the last line of its card. -->
<script lang="ts">
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import {
    askForCharacterAid,
    characterAidState,
  } from '@/stores/character-aids'
  import { Sparkles } from '@lucide/svelte'

  interface Props {
    character: CharacterDto.Output.Get
  }
  let { character }: Props = $props()

  const isLoading = $derived(!!characterAidState(character.key)?.isLoading)
</script>

<button
  type="button"
  class="-mr-2 flex h-11 shrink-0 items-center gap-1.5 px-2 text-violet-200 opacity-80 transition-opacity disabled:opacity-40"
  disabled={isLoading}
  onclick={() => askForCharacterAid(character)}
>
  <Sparkles class="size-4" />
  {isLoading ? 'Thinking…' : 'Memory aid'}
</button>
