<!-- The list of the reader, to choose what is heard. -->
<script lang="ts">
  import { WalkingApi } from '@/lib/api/walking'
  import { count } from '@/lib/count'
  import { goRoute } from '@/routes'
  import { followServer, savedText } from '@/stores/reader'
  import { forgetDeletedText, saveWalk, walk } from '@/stores/walking'
  import ReaderTexts from './ReaderTexts.svelte'

  interface Props {
    onClose: () => void
  }
  let { onClose }: Props = $props()

  /** What AI has to do first, by the id of the text. */
  let notes = $state.raw<ReadonlyMap<number, string>>(new Map())
  // only kept on this device
  const lastRead = $derived(savedText.value.id)

  async function loadNotes() {
    const unprepared = await WalkingApi.unprepared()
    notes = new Map(
      unprepared?.map(({ id, sentences, missing }) => [
        id,
        missing === sentences
          ? 'No translation yet'
          : `${count(missing, 'sentence')} without translation`,
      ]),
    )
  }
  loadNotes()
</script>

<ReaderTexts
  current={{ id: walk.value.textId, title: '', text: '' }}
  first={lastRead === null ? undefined : { id: lastRead, label: 'Last read' }}
  {notes}
  onOpen={(textId) => {
    saveWalk({ textId })
    onClose()
  }}
  onNew={() => goRoute('/reader')}
  onTexts={(texts) => {
    followServer(texts)
    forgetDeletedText(texts)
  }}
  onBack={onClose}
/>
