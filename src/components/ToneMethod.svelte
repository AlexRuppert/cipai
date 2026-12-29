<!-- How spoken tones are checked. The method is a choice only with speech recognition. -->
<script lang="ts">
  import type { Method } from '@/lib/tones/settings'
  import { canRecognize, saveToneSettings, toneMethod } from '@/stores/tones'
  import SearchModeSwitch from './SearchModeSwitch.svelte'
  import ToneStrictness from './ToneStrictness.svelte'

  const EXPLANATIONS: Record<Method, string> = {
    pitch:
      'Compares the melody of your voice, not whether you said the right syllable. The recording stays on this device.',
    recognition:
      'Checks which word the browser understands. It guesses, and may send the recording to its maker.',
  }
  const method = $derived(toneMethod())
</script>

<section class="grid gap-2">
  <h3 class="heading">How your voice is checked</h3>
  {#if canRecognize.value}
    <SearchModeSwitch
      isWide
      value={method}
      options={[
        { value: 'pitch', label: 'Pitch' },
        { value: 'recognition', label: 'Recognition' },
      ]}
      onChange={(chosen) => saveToneSettings({ method: chosen })}
    />
  {/if}
  <p class="text-sm text-surface-300">{EXPLANATIONS[method]}</p>
  {#if method === 'pitch'}<ToneStrictness />{/if}
</section>
