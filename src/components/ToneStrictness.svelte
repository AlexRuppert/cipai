<!-- How exactly spoken tones must fit. In the settings and where tones are spoken. -->
<script lang="ts">
  import { Strictnesses, type Strictness } from '@/lib/tones/strictness'
  import { updateUserSettings, userSettings } from '@/stores/user-settings'

  const LABELS: Record<Strictness, string> = {
    veryLenient: 'Very lenient',
    lenient: 'Lenient',
    normal: 'Normal',
    strict: 'Strict',
    veryStrict: 'Very strict',
  }
</script>

<label
  class="grid w-full grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-surface-300-700 p-3 text-left"
>
  <span class="text-sm">How strictly spoken tones are checked</span>
  <select
    class="select h-11 w-auto text-base"
    value={userSettings.value.toneStrictness}
    onchange={(event) =>
      updateUserSettings({
        toneStrictness: event.currentTarget.value as Strictness,
      })}
  >
    {#each Strictnesses as strictness (strictness)}
      <option value={strictness}>{LABELS[strictness]}</option>
    {/each}
  </select>
  <span class="col-span-2 text-xs opacity-70">
    For the pitch of your voice. Counts from the next recording.
  </span>
</label>
