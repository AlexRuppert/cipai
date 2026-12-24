<!-- A word that opens its dictionary card in place, so that a review is not left. -->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'
  import LazyPopup from './LazyPopup.svelte'
  import PhraseCard from './PhraseCard.svelte'

  interface Props extends CustomElement {
    phrase: PhraseDto.Output.Get
    /** Not for words that are in the library anyway. */
    enableAddToLibrary?: boolean
    addedKeys?: ReadonlySet<string>
    onAdded?: (key: string) => void
    /** Inside the button. */
    children: Snippet
  }
  let {
    phrase,
    enableAddToLibrary = true,
    addedKeys,
    onAdded,
    children,
    ...rest
  }: Props = $props()
</script>

<LazyPopup kind="popover" trigger={children} {...rest}>
  <Popover.Content
    class="max-h-[min(70dvh,var(--available-height,70dvh))] w-[min(90vw,400px)] overflow-y-auto rounded-md border border-surface-300-700 bg-surface-50-950 shadow-lg"
  >
    <PhraseCard {phrase} {enableAddToLibrary} {addedKeys} {onAdded} />
  </Popover.Content>
</LazyPopup>
