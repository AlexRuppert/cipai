<!-- The tags of one word, with those that AI suggests. Opened from the menu of its card. -->
<script lang="ts">
  import { suggestTags, tagSuggestions } from '@/stores/tag-suggestions'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import { untrack, type ComponentProps } from 'svelte'
  import type { TaggedPhrase } from '@/stores/tag-suggestions'
  import BottomSheet from './BottomSheet.svelte'
  import TagsPicker from './TagsPicker.svelte'

  interface Props extends Pick<
    ComponentProps<typeof TagsPicker>,
    'tags' | 'onAssignTags' | 'onRemoveTags' | 'onCreateTags'
  > {
    phrase: TaggedPhrase
    onClose: () => void
  }
  let { phrase, onClose, ...picker }: Props = $props()

  // the tap in the menu asked for it; an answer that is there costs nothing
  untrack(() => {
    if (!tagSuggestions(phrase)?.tags) void suggestTags(phrase)
  })
</script>

<BottomSheet title={`Tags for ${phrase.charText}`} isFromMenu {onClose}>
  <TagsPicker inline editable suggestFor={phrase} {...picker} />
  {#snippet footer()}
    <Dialog.CloseTrigger class="btn preset-filled-primary-500 h-11 flex-1">
      Done
    </Dialog.CloseTrigger>
  {/snippet}
</BottomSheet>
