<script lang="ts">
  import type { CharacterViewOptions } from '@/lib/dictionary/character'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { characterDisplayOptions } from '@/stores/app'

  interface Props extends CustomElement {
    char: string
    pinyin?: string | null
    viewOptions?: CharacterViewOptions
  }

  const TONE_MARKS = ['ˉ', 'ˊ', 'ˇ', 'ˋ', '']

  let {
    char,
    pinyin,
    class: className,
    viewOptions = {
      showPinyin: true,
      showToneMarks: true,
      showColor: true,
      pinyinPosition: 'bottom',
    },
    ...rest
  }: Props = $props()

  let pinyinToneMarks = $derived.by(() =>
    convertPinyinToToneMarks(pinyin ?? ''),
  )

  let toneNumber: 1 | 2 | 3 | 4 | 5 = $derived.by(() => {
    try {
      return +(pinyin?.slice(-1) ?? 5) as 1 | 2 | 3 | 4 | 5
    } catch (e) {
      return 5 // Default to neutral tone if there's an error
    }
  })
  let colorClass = $derived.by(() => {
    if (!viewOptions.showColor || !pinyin) {
      return ''
    }

    return characterDisplayOptions.value.colorTonesClasses[toneNumber] ?? ''
  })

  let toneMark: string = $derived(TONE_MARKS[toneNumber - 1] ?? '')
</script>

<div
  class={[
    colorClass,
    'inline-flex place-items-center text-[1.5em] w-fit flex-col',
    viewOptions.pinyinPosition === 'right' && 'flex-row gap-1',
    viewOptions.showToneMarks && toneMark && 'mt-[.5em]',
    className,
  ]}
  {...rest}
>
  <div class="flex relative flex-col">
    {#if viewOptions.showToneMarks}
      <div
        class={['font-extralight absolute top-[-.5em] text-center w-full']}
        aria-hidden="true"
      >
        {#if toneMark}
          {toneMark}
        {:else}
          <span class="opacity-0">ˉ</span>
        {/if}
      </div>
    {/if}
    <div lang="zh" class={['[text-shadow:0px_0px_2px_#000000] mb-[.1em]']}>
      {char}
    </div>
  </div>
  {#if viewOptions.showPinyin}
    <div
      class={[
        'font-light',
        // the tone colors are too dark for small letters on a colored word
        viewOptions.isPinyinSmall
          ? 'text-xs text-surface-200'
          : 'text-lg leading-[.5em]',
        viewOptions.pinyinPosition !== 'right' &&
          !viewOptions.isPinyinSmall &&
          'pb-2',
      ]}
    >
      {pinyinToneMarks ?? ''}
    </div>
  {/if}
</div>
