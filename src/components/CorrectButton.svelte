<!-- Opens the form to correct an AI entry; see App.svelte. -->
<script lang="ts">
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { entryToCorrect } from '@/stores/corrections'
  import Pencil from '@lucide/svelte/icons/pencil'

  interface Props {
    entry: PhraseDto.Output.GetNoSegments
    class?: string
  }
  let { entry, class: className }: Props = $props()
</script>

<button
  type="button"
  class={['btn-icon size-11 shrink-0', className]}
  title="Correct"
  aria-label={`Correct ${entry.charText}`}
  aria-haspopup="dialog"
  onclick={() => (entryToCorrect.value = entry)}
>
  <Pencil class="size-4 opacity-60" />
</button>
