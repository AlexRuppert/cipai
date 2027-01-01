<!-- The voices of this device: hearing and choosing them, the download, and which one reads where. -->
<script lang="ts">
  import type { NaturalPlace } from '@/lib/speech/voice-settings'
  import { NATURAL_VOICES } from '@/lib/speech/natural/voices'
  import {
    chooseListeningVoice,
    chosenNatural,
    nameOfChoice,
    type NaturalChoice,
  } from '@/stores/listening-voice'
  import { naturalVoice, setNatural } from '@/stores/natural-voice'
  import { voiceSettings } from '@/stores/voice-settings'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import SettingRow from './SettingRow.svelte'
  import SettingsCard from './SettingsCard.svelte'
  import VoiceChoice from './VoiceChoice.svelte'
  import VoiceDownload from './VoiceDownload.svelte'

  const PLACES: { place: NaturalPlace; label: string }[] = [
    { place: 'reader', label: 'Sentences in the reader' },
    { place: 'sentences', label: 'Example sentences' },
    { place: 'review', label: 'Reviews' },
    { place: 'words', label: 'Single words' },
    { place: 'listening', label: 'Listening training' },
  ]

  const isAvailable = $derived(
    naturalVoice.value.files === 'ready' && !naturalVoice.value.problem,
  )
</script>

<SettingsCard title="Voice" icon={Volume2}>
  <VoiceChoice />
  <VoiceDownload />

  <p class="heading text-sm">Which voice reads</p>
  {#each PLACES as { place, label } (place)}
    <SettingRow {label}>
      <select
        class="select h-11 w-auto text-base"
        value={voiceSettings.value.naturalIn[place] ? 'natural' : 'device'}
        onchange={(event) =>
          setNatural(place, event.currentTarget.value === 'natural')}
      >
        <option value="natural">Natural if available</option>
        <option value="device">This device</option>
      </select>
    </SettingRow>
  {/each}
  {#if voiceSettings.value.naturalIn.listening}
    <div class="animate-rise-in">
      <SettingRow
        label="Natural voice for listening"
        hint="“Mixed” takes another voice for each question."
      >
        <select
          class="select h-11 w-auto text-base"
          value={chosenNatural()}
          onchange={(event) =>
            chooseListeningVoice(event.currentTarget.value as NaturalChoice)}
        >
          {#each [...NATURAL_VOICES, 'mixed'] as const as choice (choice)}
            <option value={choice}>{nameOfChoice(choice)}</option>
          {/each}
        </select>
      </SettingRow>
    </div>
  {/if}
  <div class="flex gap-2 rounded-lg bg-warning-500/15 p-3 text-sm">
    <TriangleAlert class="mt-0.5 size-4 shrink-0" />
    <div class="grid gap-1.5">
      <p>
        The natural voice is made for sentences. Single words, also on cards and
        in reviews, can sound odd or wrong.
      </p>
      <p>
        It also starts later: on an iPhone, a sentence can take about 3 seconds.
        The reader and reviews prepare most sounds in advance.
      </p>
    </div>
  </div>
  <p class="text-xs opacity-70">
    {#if !isAvailable}
      The natural voice is not available now, so this device reads everywhere.
    {/if}
    This device always reads in the training of tones and what contains Latin letters.
    These choices are for this device only.
  </p>
</SettingsCard>
