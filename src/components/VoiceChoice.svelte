<!--
  Every voice says the same sentence with one tap. The natural ones are recorded, so that they can be
  heard before the download, and a tap also chooses among them.
-->
<script lang="ts">
  import { loadRecording, playSounds } from '@/lib/speech/natural/player'
  import {
    recordingName,
    samples,
    type SampleId,
  } from '@/lib/speech/natural/samples'
  import {
    NATURAL_VOICES,
    nameOfVoice,
    type NaturalVoice,
  } from '@/lib/speech/natural/voices'
  import { deviceVoices, speak, stopReading } from '@/lib/speech/tts'
  import { chooseNaturalVoice } from '@/stores/natural-voice'
  import { updateVoiceSettings, voiceSettings } from '@/stores/voice-settings'
  import Check from '@lucide/svelte/icons/check'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import { toaster } from './Toaster.svelte'

  const RECORDINGS = import.meta.glob<string>('@/assets/voices/*.wav', {
    query: '?url',
    import: 'default',
    eager: true,
  })
  const urlOf = (voice: NaturalVoice, id: SampleId) =>
    Object.entries(RECORDINGS).find(([path]) =>
      path.endsWith(`/${recordingName(voice, id)}`),
    )?.[1]

  const settings = $derived(voiceSettings.value)
  let index = $state<number>(0)
  const sample = $derived(samples[index]!)
  /** What is heard now. */
  let playing = $state.raw<{ voice: NaturalVoice | 'device' } | null>(null)

  /** Browsers may add theirs later. */
  let installed = $state.raw(deviceVoices())
  $effect(() => {
    const load = () => (installed = deviceVoices())
    window.speechSynthesis?.addEventListener('voiceschanged', load)
    return () => {
      window.speechSynthesis?.removeEventListener('voiceschanged', load)
      stopReading()
    }
  })

  /** Returns what to call at its end, which does nothing if another voice began meanwhile. */
  function begin(voice: NaturalVoice | 'device') {
    stopReading()
    const run = { voice }
    playing = run
    return () => {
      if (playing === run) playing = null
    }
  }

  function hearDevice() {
    const end = begin('device')
    speak({ text: sample.text, place: 'tones' }, { onEnd: end, onStop: end })
  }

  async function hearNatural(voice: NaturalVoice) {
    const end = begin(voice)
    const url = urlOf(voice, sample.id)
    try {
      if (url) await playSounds([loadRecording(url)])
    } catch (error) {
      console.warn('The recording could not be played', error)
      toaster.error({ title: 'The voice could not be played' })
    } finally {
      end()
    }
  }

  function nextSample() {
    stopReading()
    playing = null
    index = (index + 1) % samples.length
  }
</script>

{#snippet speaker(voice: NaturalVoice | 'device')}
  <Volume2
    class={[
      'size-4 shrink-0',
      playing?.voice === voice ? 'animate-awaited' : 'opacity-70',
    ]}
  />
{/snippet}

<div class="rounded-lg border border-surface-300-700 p-3">
  <p class="heading text-sm">Tap a voice to hear it say</p>
  <div class="flex items-center gap-2">
    <!-- as high as the longest sample, so that the voices stay under the finger -->
    <div class="grid min-w-0 flex-1 items-center" aria-live="polite">
      {#each samples as { id, text, translation } (id)}
        {const isShown = $derived(id === sample.id)}
        <div
          class={['col-start-1 row-start-1', !isShown && 'invisible']}
          aria-hidden={!isShown}
        >
          <p lang="zh">{text}</p>
          <p class="text-xs opacity-70">{translation}</p>
        </div>
      {/each}
    </div>
    <button
      type="button"
      class="btn preset-tonal h-11 shrink-0 gap-1 px-3 text-sm"
      aria-label="Another example"
      title="Another example"
      onclick={nextSample}
    >
      {index + 1}/{samples.length}
      <ChevronRight class="size-4" />
    </button>
  </div>

  <p class="heading mt-3 mb-1.5 text-sm">Voice of this device</p>
  <div class="flex gap-2">
    <button
      type="button"
      class="btn preset-tonal h-11 flex-1 justify-start px-3 text-sm"
      onclick={hearDevice}
    >
      {@render speaker('device')} This device
    </button>
    {#if installed.length > 1}
      <select
        class="select h-11 min-w-0 flex-1 text-base"
        aria-label="Voice of this device"
        value={settings.deviceVoice}
        onchange={(event) => {
          updateVoiceSettings({ deviceVoice: event.currentTarget.value })
          hearDevice()
        }}
      >
        <option value="">Automatic</option>
        {#each installed as { name, voiceURI } (voiceURI)}
          <option value={name}>{name}</option>
        {/each}
      </select>
    {/if}
  </div>

  <div role="radiogroup" aria-label="Natural voice">
    <p class="heading mt-3 text-sm">Natural voices</p>
    <p class="mb-1.5 text-xs">A tap also chooses the voice.</p>
    <div class="grid grid-cols-2 gap-2">
      {#each NATURAL_VOICES as voice (voice)}
        {const isChosen = $derived(voice === settings.naturalVoice)}
        <button
          type="button"
          role="radio"
          aria-checked={isChosen}
          class={[
            'btn h-11 justify-start px-3 text-sm',
            isChosen ? 'preset-filled-secondary-500' : 'preset-tonal',
          ]}
          onclick={() => {
            void hearNatural(voice)
            void chooseNaturalVoice(voice)
          }}
        >
          {@render speaker(voice)}
          <span class="flex-1 text-left">{nameOfVoice(voice)}</span>
          {#if isChosen}<Check class="size-4 shrink-0" />{/if}
        </button>
      {/each}
    </div>
  </div>
</div>
