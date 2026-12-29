<!-- The natural voice was chosen, but its files are missing or incomplete: iOS deletes them when space is short. -->
<script lang="ts">
  import {
    downloadNaturalVoice,
    isAskingForVoice,
    naturalVoice,
    useDeviceEverywhere,
  } from '@/stores/natural-voice'
  import ConfirmDialog from './ConfirmDialog.svelte'

  const { files, doneMB, totalMB } = $derived(naturalVoice.value)
  const isIncomplete = $derived(files === 'incomplete')
</script>

{#if isAskingForVoice.value}
  <ConfirmDialog
    title={isIncomplete
      ? 'Go on with the download?'
      : 'Download the voice again?'}
    description={isIncomplete
      ? `The natural voice is not complete: ${doneMB} of ${totalMB} MB are on this device.`
      : `The natural voice is no longer on this device. It needs ${totalMB} MB.`}
    confirmLabel={isIncomplete ? 'Continue' : 'Download'}
    isHarmless
    cancelLabel="Later"
    other={{ label: 'Use this device’s voice', onSelect: useDeviceEverywhere }}
    onConfirm={async () => {
      void downloadNaturalVoice()
      return true
    }}
    onClose={() => (isAskingForVoice.value = false)}
  />
{/if}
