<script lang="ts">
  import { toaster } from '@/components/Toaster.svelte'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { Copy } from '@lucide/svelte'
  import { Menu, Portal } from '@skeletonlabs/skeleton-svelte'

  export interface CopyMenuOption {
    value: string
    label: string
    onSelect?: (context: {
      value: string
      charText: string
      pinyinToneNumbersText: string
    }) => void | Promise<void>
  }

  export interface CopyMenuSelectionContext {
    value: string
    option: CopyMenuOption
    charText: string
    pinyinToneNumbersText: string
  }

  interface Props extends CustomElement {
    charText: string
    pinyinToneNumbersText: string
    options?: CopyMenuOption[]
    onOptionSelect?: (context: CopyMenuSelectionContext) => void | Promise<void>
  }

  let {
    charText,
    pinyinToneNumbersText,
    options = [],
    onOptionSelect,
    class: className,
    ...rest
  }: Props = $props()

  const DEFAULT_OPTIONS: CopyMenuOption[] = [
    { value: 'copy-hanzi', label: 'Copy Hanzi' },
    { value: 'copy-pinyin', label: 'Copy Pinyin' },
  ]

  let menuOptions = $derived.by(() => [...DEFAULT_OPTIONS, ...options])

  function handleSelect(value: string) {
    const option = menuOptions.find((item) => item.value === value)
    if (!option) {
      console.warn('Unknown option selected:', value)
      return
    }

    const context = {
      value: option.value,
      option,
      charText,
      pinyinToneNumbersText,
    }

    if (option.value === 'copy-hanzi') {
      navigator.clipboard.writeText(charText)
      toaster.success({ title: 'Copied Hanzi', description: charText })
    } else if (option.value === 'copy-pinyin') {
      const pinyinWithToneMarks =
        convertPinyinToToneMarks(pinyinToneNumbersText) ?? ''
      navigator.clipboard.writeText(pinyinWithToneMarks)
      toaster.success({
        title: 'Copied Pinyin',
        description: pinyinWithToneMarks,
      })
    } else {
      void option.onSelect?.(context)
    }

    void onOptionSelect?.(context)
  }
</script>

<Menu onSelect={({ value }) => handleSelect(value)}>
  <Menu.Trigger class={['btn p-2', className]}><Copy /></Menu.Trigger>
  <Portal>
    <Menu.Positioner>
      <Menu.Content>
        {#each menuOptions as option}
          <Menu.Item value={option.value}>
            <Menu.ItemText>{option.label}</Menu.ItemText>
          </Menu.Item>
        {/each}
      </Menu.Content>
    </Menu.Positioner>
  </Portal>
</Menu>
