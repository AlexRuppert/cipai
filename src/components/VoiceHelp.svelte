<!-- What to do if nothing Chinese can be heard, or if the voice is not good. -->
<script lang="ts">
  import { openVoiceSettings } from '@/stores/links'
</script>

<ul class="grid list-disc gap-2 pl-5 text-sm opacity-80">
  <li>Turn up the volume and switch off silent mode.</li>
  <li>
    iPhone: Safari always uses the simple voice of the system. A better one from
    the Settings app does not reach Cipai.
  </li>
  <li>
    Other devices: add a Chinese (China mainland) voice in the settings for
    text-to-speech, then restart the browser.
  </li>
  <li>
    Cipai has a natural voice of its own to download, for everything but the
    training of tones and listening:
    <button type="button" class="underline" onclick={openVoiceSettings}>
      choose a voice
    </button>.
  </li>
</ul>
