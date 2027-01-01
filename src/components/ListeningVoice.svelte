<!-- Changes the voice in the middle of a listening round. Only with the natural voice on the device. -->
<script lang="ts">
  import { NATURAL_VOICES } from '@/lib/speech/natural/voices'
  import {
    chooseListeningVoice,
    listeningVoice,
    nameOfChoice,
    type VoiceChoice,
  } from '@/stores/listening-voice'
  import { naturalVoice } from '@/stores/natural-voice'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import Check from '@lucide/svelte/icons/check'
  import { Menu } from '@skeletonlabs/skeleton-svelte'
  import LazyPopup from './LazyPopup.svelte'

  interface Props {
    /** The new voice can read, still within the tap if possible. */
    onChosen: () => void
  }
  let { onChosen }: Props = $props()

  const CHOICES: VoiceChoice[] = [...NATURAL_VOICES, 'mixed', 'device']
  const current = $derived(listeningVoice())
</script>

{#if naturalVoice.value.files === 'ready' && !naturalVoice.value.problem}
  <LazyPopup
    kind="menu"
    class="btn h-11 shrink-0 gap-1.5 rounded-full px-2.5 text-sm hover:preset-tonal"
    aria-label={`Voice: ${nameOfChoice(current)}. Change`}
    title="Change the voice"
    onSelect={(choice) => chooseListeningVoice(choice as VoiceChoice, onChosen)}
  >
    {#snippet trigger()}
      <AudioLines class="size-4" />
      {nameOfChoice(current)}
    {/snippet}
    <Menu.Content>
      {#each CHOICES as choice (choice)}
        <Menu.Item value={choice} class="h-11">
          <Menu.ItemText>
            {nameOfChoice(choice)}
            {#if choice === 'mixed'}
              <span class="text-xs opacity-70">another for each question</span>
            {/if}
          </Menu.ItemText>
          {#if choice === current}
            <Check class="ml-auto size-4" aria-label="Chosen" />
          {/if}
        </Menu.Item>
      {/each}
    </Menu.Content>
  </LazyPopup>
{/if}
