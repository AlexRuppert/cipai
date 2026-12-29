<!-- A small mark above a word of a text, and the same one in the legend. -->
<script lang="ts">
  import { READER_MARKS, type ReaderMark } from '@/lib/reader/marks'
  import type { CustomElement } from '@/lib/svelte.svelte'

  interface Props {
    mark: ReaderMark
    class?: CustomElement['class']
  }
  let { mark, class: className }: Props = $props()
</script>

<span
  class={['size-1.5 shrink-0', READER_MARKS[mark].class, className]}
  data-mark={mark}
></span>
