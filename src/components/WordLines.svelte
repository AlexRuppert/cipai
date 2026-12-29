<!-- A word in a list: Hanzi and pinyin, and the meaning below. -->
<script lang="ts">
  import type { Explanation } from '@/lib/dictionary/explanation'
  import { mainFirst } from '@/lib/dictionary/meanings'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'

  interface Props {
    word: {
      charText: string
      pinyinText: string
      definitions?: string[]
      explanation?: Explanation | null
    }
  }
  let { word }: Props = $props()
</script>

<span class="block min-w-0 flex-1 text-left">
  <span class="flex items-baseline gap-2">
    <span class="text-xl" lang="zh">{word.charText}</span>
    <span class="truncate text-sm text-secondary-300">
      {convertPinyinToToneMarks(word.pinyinText)}
    </span>
  </span>
  <span class="block truncate text-sm opacity-70">
    {mainFirst(word).join(' / ')}
  </span>
</span>
