<!-- How the text is shown. Flat, so that they do not look like the views above them. -->
<script lang="ts">
  import type { SavedText } from '@/lib/reader/saved-text'
  import Highlighter from '@lucide/svelte/icons/highlighter'
  import Palette from '@lucide/svelte/icons/palette'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import DisplayButton from './DisplayButton.svelte'
  import PinyinButton from './PinyinButton.svelte'

  type Display = Pick<SavedText, 'pinyin' | 'sound' | 'tones' | 'levels'>
  interface Props {
    display: Display
    onChange: (changes: Partial<Display>) => void
  }
  let { display, onChange }: Props = $props()

  const TOGGLES = [
    {
      key: 'sound',
      caption: 'Sound',
      label: 'Read tapped words aloud',
      icon: Volume2,
    },
    {
      key: 'tones',
      caption: 'Tones',
      label: 'Color the characters by tone',
      icon: Palette,
    },
    {
      key: 'levels',
      caption: 'Levels',
      label: 'Mark new words and those being learned',
      icon: Highlighter,
    },
  ] as const
</script>

<div
  class="mx-auto flex w-full max-w-md px-2"
  role="group"
  aria-label="How the text is shown"
>
  {#each TOGGLES as { key, caption, label, icon: Icon } (key)}
    <DisplayButton
      class="flex-1"
      isOn={display[key]}
      isPressed={display[key]}
      {caption}
      {label}
      onclick={() => onChange({ [key]: !display[key] })}
    >
      <Icon class="size-5" />
    </DisplayButton>
  {/each}
  <PinyinButton
    class="flex-1"
    mode={display.pinyin}
    onChange={(pinyin) => onChange({ pinyin })}
  />
</div>
