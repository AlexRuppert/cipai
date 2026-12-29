<!-- How exactly spoken tones must fit. In the settings and where tones are spoken. -->
<script lang="ts">
  import { Strictnesses, type Strictness } from '@/lib/tones/strictness'
  import { updateUserSettings, userSettings } from '@/stores/user-settings'
  import SettingRow from './SettingRow.svelte'

  const LABELS: Record<Strictness, string> = {
    veryLenient: 'Very lenient',
    lenient: 'Lenient',
    normal: 'Normal',
    strict: 'Strict',
    veryStrict: 'Very strict',
  }
</script>

<SettingRow
  label="How strictly spoken tones are checked"
  hint="For the pitch of your voice. Counts from the next recording."
>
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
</SettingRow>
