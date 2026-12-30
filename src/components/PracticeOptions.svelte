<!-- How Chinese is shown in a practice, for its header. -->
<script lang="ts">
  import {
    practiceDisplay,
    updatePracticeDisplay,
  } from '@/stores/practice-display'
  import Palette from '@lucide/svelte/icons/palette'
  import DisplayButton from './DisplayButton.svelte'
  import PinyinButton from './PinyinButton.svelte'

  const { pinyin, tones } = $derived(practiceDisplay.value)
</script>

<div
  class="ml-auto flex shrink-0"
  role="group"
  aria-label="How Chinese is shown"
>
  <DisplayButton
    class="w-12"
    isOn={tones}
    isPressed={tones}
    caption="Tones"
    label="Color the characters by tone"
    key="T"
    onclick={() => updatePracticeDisplay({ tones: !tones })}
  >
    <Palette class="size-5" />
  </DisplayButton>
  <PinyinButton
    class="w-17"
    mode={pinyin}
    onChange={(mode) => updatePracticeDisplay({ pinyin: mode })}
  />
</div>
