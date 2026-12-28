<!-- Opens the dictionary entry of a word of the library in place, for cards that show only a part of it. -->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import BookA from '@lucide/svelte/icons/book-a'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    phrase: PhraseDto.Output.Get
    class?: CustomElement['class']
  }
  let { phrase, class: className }: Props = $props()
</script>

<WordPopup
  {phrase}
  enableAddToLibrary={false}
  class={['btn size-11 shrink-0 p-2', className]}
  aria-label={`Dictionary entry of ${phrase.charText}`}
  title="Dictionary entry"
>
  <BookA class="size-4" />
</WordPopup>
