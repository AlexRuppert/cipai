<!-- Which words have pinyin: a tap goes on to the next choice. -->
<script lang="ts">
  import { PINYIN_MODES, type PinyinMode } from '@/lib/reader/saved-text'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import DisplayButton from './DisplayButton.svelte'

  interface Props {
    class?: CustomElement['class']
    mode: PinyinMode
    onChange: (mode: PinyinMode) => void
  }
  let { class: className, mode, onChange }: Props = $props()

  const CAPTIONS: Record<PinyinMode, string> = {
    all: 'All pinyin',
    unknown: 'If unknown',
    none: 'No pinyin',
  }

  function change() {
    const next = PINYIN_MODES.indexOf(mode) + 1
    onChange(PINYIN_MODES[next % PINYIN_MODES.length]!)
  }
</script>

<DisplayButton
  class={className}
  isOn={mode !== 'none'}
  caption={CAPTIONS[mode]}
  label={`Pinyin: ${mode}`}
  title="Which words have pinyin"
  key="Y"
  onclick={change}
>
  <span class="text-base leading-5 font-medium" aria-hidden="true">pīn</span>
</DisplayButton>
