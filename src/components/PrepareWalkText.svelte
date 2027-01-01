<!-- Lets AI translate a saved text that is heard on a walk, as in the reader. -->
<script lang="ts">
  import { ReaderApi } from '@/lib/api/reader'
  import { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { cutText } from '@/lib/reader/reading'
  import { createLatest } from '@/lib/search/search-state'
  import { untrack } from 'svelte'
  import PrepareText from './PrepareText.svelte'

  interface Props {
    textId: number
    /** AI has answered, maybe not for all sentences. */
    onPrepared: () => void
  }
  let { textId, onPrepared }: Props = $props()

  const loaded = new LoadedText()
  const latest = createLatest()
  const isAsking = $derived(!!loaded.helpState?.isLoading)
  let wasAsking = false

  async function load(id: number) {
    const isCurrent = latest.start()
    const saved = await ReaderApi.getText(id)
    if (saved && isCurrent()) loaded.load(cutText(saved.content), id)
  }
  // also if it was asked before the user left the screen and came back
  function follow(isAsking: boolean) {
    if (wasAsking && !isAsking) onPrepared()
    wasAsking = isAsking
  }

  $effect(() => {
    const id = textId
    untrack(() => load(id))
    return () => latest.start()
  })
  $effect(() => {
    const now = isAsking
    untrack(() => follow(now))
  })
</script>

<!-- keeps its place while the text is loaded -->
<div class="min-h-11"><PrepareText {loaded} /></div>
