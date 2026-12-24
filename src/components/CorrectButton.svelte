<!-- Opens the form to correct an AI entry; see App.svelte. -->
<script lang="ts">
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { entryToCorrect } from '@/stores/corrections'
  import { Pencil } from '@lucide/svelte'

  interface Props {
    entry: PhraseDto.Output.GetNoSegments
    class?: string
  }
  let { entry, class: className }: Props = $props()
</script>

<button
  type="button"
  class={[
    'flex h-11 shrink-0 items-center gap-1.5 px-2 text-sm text-violet-200 opacity-80',
    className,
  ]}
  aria-label={`Correct ${entry.charText}`}
  aria-haspopup="dialog"
  onclick={() => (entryToCorrect.value = entry)}
>
  <Pencil class="size-3.5" />
  Correct
</button>
