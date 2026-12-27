<script lang="ts">
  import { toaster } from '@/components/Toaster.svelte'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { pushWithQueryParams } from '@/lib/query-params'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import Copy from '@lucide/svelte/icons/copy'
  import { Menu } from '@skeletonlabs/skeleton-svelte'
  import LazyPopup from './LazyPopup.svelte'

  export interface CopyMenuOption {
    value: string
    label: string
    onSelect?: (context: {
      value: string
      charText: string
      pinyinText: string
    }) => void | Promise<void>
  }

  interface Props extends CustomElement {
    charText: string
    pinyinText: string
    options?: CopyMenuOption[]
  }

  let {
    charText,
    pinyinText,
    options = [],
    class: className,
    ...rest
  }: Props = $props()

  const DEFAULT_OPTIONS: CopyMenuOption[] = [
    { value: 'copy-hanzi', label: 'Copy Hanzi' },
    { value: 'copy-pinyin', label: 'Copy Pinyin' },
    { value: 'search-hanzi', label: 'Search Hanzi' },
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
      pinyinText,
    }

    if (option.value === 'copy-hanzi') {
      navigator.clipboard.writeText(charText)
      toaster.success({ title: 'Copied Hanzi', description: charText })
    } else if (option.value === 'copy-pinyin') {
      const pinyinWithToneMarks = convertPinyinToToneMarks(pinyinText) ?? ''
      navigator.clipboard.writeText(pinyinWithToneMarks)
      toaster.success({
        title: 'Copied Pinyin',
        description: pinyinWithToneMarks,
      })
    } else if (option.value === 'search-hanzi') {
      pushWithQueryParams('/search', { q: charText })
    } else {
      void option.onSelect?.(context)
    }
  }
</script>

<LazyPopup
  kind="menu"
  onSelect={handleSelect}
  class={['btn min-h-11 min-w-11 p-2', className]}
  aria-label={`Copy or search ${charText}`}
  {...rest}
>
  {#snippet trigger()}<Copy class="size-4" />{/snippet}

  <Menu.Content>
    {#each menuOptions as option}
      <Menu.Item value={option.value}>
        <Menu.ItemText>{option.label}</Menu.ItemText>
      </Menu.Item>
    {/each}
  </Menu.Content>
</LazyPopup>
