<script lang="ts">
  import type { CharacterViewOptions } from '@/lib/dictionary/character'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { characterDisplayOptions } from '@/stores/app'

  interface Props extends CustomElement {
    char: string
    pinyinToneNumbers?: string | null
    viewOptions?: CharacterViewOptions
  }

  const TONE_MARKS = ['ˉ', 'ˊ', 'ˇ', 'ˋ', '']

  let {
    char,
    pinyinToneNumbers,
    class: className,
    viewOptions = {
      showPinyin: false,
      showToneMarks: false,
      showColor: false,
      pinyinPosition: 'bottom',
    },
    ...rest
  }: Props = $props()

  let pinyin = $derived.by(() =>
    convertPinyinToToneMarks(pinyinToneNumbers ?? ''),
  )

  let toneNumber: 1 | 2 | 3 | 4 | 5 = $derived.by(() => {
    try {
      return +(pinyinToneNumbers?.slice(-1) ?? 5) as 1 | 2 | 3 | 4 | 5
    } catch (e) {
      return 5 // Default to neutral tone if there's an error
    }
  })
  let colorClass = $derived.by(() => {
    if (!viewOptions.showColor || !pinyinToneNumbers) {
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
      <div class={['font-extralight absolute top-[-.5em] text-center w-full']}>
        {#if toneMark}
          {toneMark}
        {:else}
          <span class="opacity-0">ˉ</span>
        {/if}
      </div>
    {/if}
    <div
      class={[
        'px-[0.07em] [text-shadow:0px_0px_2px_#000000] mb-[.1em]',
        { 'px-[0.2em]': viewOptions.showPinyin },
      ]}
    >
      {char}
    </div>
  </div>
  {#if viewOptions.showPinyin}
    <div class="text-lg leading-[.5em] font-light pb-2">
      {pinyin ?? ''}
    </div>
  {/if}
</div>
