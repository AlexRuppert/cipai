<!-- How the text is shown. Flat, so that they do not look like the views above them. -->
<script lang="ts">
  import { PINYIN_MODES, type SavedText } from '@/lib/reader/saved-text'
  import Highlighter from '@lucide/svelte/icons/highlighter'
  import Palette from '@lucide/svelte/icons/palette'
  import Volume2 from '@lucide/svelte/icons/volume-2'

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
  const PINYIN_CAPTIONS = {
    all: 'All pinyin',
    unknown: 'If unknown',
    none: 'No pinyin',
  }

  function changePinyin() {
    const next = PINYIN_MODES.indexOf(display.pinyin) + 1
    onChange({ pinyin: PINYIN_MODES[next % PINYIN_MODES.length] })
  }

  const buttonClass = (isOn: boolean) => [
    'flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs transition-colors duration-150 motion-reduce:transition-none',
    isOn ? 'text-primary-400' : 'text-surface-400',
  ]
</script>

{#snippet slash(isOn: boolean)}
  <span
    class={[
      'absolute top-1/2 left-1/2 h-0.5 w-6 -translate-1/2 -rotate-45 rounded-full bg-current transition-opacity duration-150 motion-reduce:transition-none',
      isOn && 'opacity-0',
    ]}
    aria-hidden="true"
  ></span>
{/snippet}

<div
  class="mx-auto flex w-full max-w-md px-2"
  role="group"
  aria-label="How the text is shown"
>
  {#each TOGGLES as { key, caption, label, icon: Icon } (key)}
    <button
      type="button"
      class={buttonClass(display[key])}
      aria-pressed={display[key]}
      aria-label={label}
      title={label}
      onclick={() => onChange({ [key]: !display[key] })}
    >
      <span class="relative">
        <Icon class="size-5" />
        {@render slash(display[key])}
      </span>
      {caption}
    </button>
  {/each}
  <button
    type="button"
    class={buttonClass(display.pinyin !== 'none')}
    aria-label={`Pinyin: ${display.pinyin}`}
    title="Which words have pinyin"
    onclick={changePinyin}
  >
    <span class="relative text-base leading-5 font-medium" aria-hidden="true">
      pīn
      {@render slash(display.pinyin !== 'none')}
    </span>
    {PINYIN_CAPTIONS[display.pinyin]}
  </button>
</div>
