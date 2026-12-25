<!-- The memory aid of a character, written by AI for everyone. -->
<script lang="ts">
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import { llmApiKey } from '@/stores/app'
  import {
    askForCharacterAid,
    characterAidState,
    deleteCharacterAid,
  } from '@/stores/character-aids'
  import { RotateCw, Trash2 } from '@lucide/svelte'
  import AiKeyNeeded from './AiKeyNeeded.svelte'
  import Disclosure from './Disclosure.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import LoadingBar from './LoadingBar.svelte'

  interface Props {
    /** With what AI added, see `withMemoryAid`. */
    character: CharacterDto.Output.Get
  }
  let { character }: Props = $props()

  const status = $derived(characterAidState(character.key))
</script>

{#snippet iconButton(label: string, Icon: typeof Trash2, onclick: () => void)}
  <button
    type="button"
    class="btn-icon size-11 shrink-0"
    aria-label={label}
    title={label}
    disabled={status?.isLoading}
    {onclick}
  >
    <Icon class="size-4 opacity-60" />
  </button>
{/snippet}

<div class="relative">
  {#if status?.isLoading}<LoadingBar />{/if}
  {#if character.memoryAid}
    <hr class="hr" />
    <Disclosure class="leading-snug wrap-anywhere">
      {#snippet summary()}
        {@render aiBadge()}
        {character.memoryAid}
      {/snippet}
      <div class="flex justify-end">
        {@render iconButton('Suggest another', RotateCw, () =>
          askForCharacterAid(character),
        )}
        {@render iconButton('Delete memory aid', Trash2, () =>
          deleteCharacterAid(character),
        )}
      </div>
    </Disclosure>
  {/if}
  {#if status?.needsKey && !llmApiKey.value}
    <div class="px-2"><AiKeyNeeded /></div>
  {:else if status?.error}
    <p class="animate-rise-in px-2 pb-2 text-sm text-error-100" role="alert">
      {status.error}
    </p>
  {/if}
</div>
