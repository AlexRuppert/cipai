<!-- "I know HSK 3": marks all grammar points up to a level as known. -->
<script lang="ts">
  import { chapters } from '@/lib/grammar/catalogue'
  import { knowUpTo, undoOf } from '@/lib/grammar/states'
  import { changeGrammarStates, grammarStates } from '@/stores/grammar'
  import ChoiceSheet from './ChoiceSheet.svelte'
  import { toaster } from './Toaster.svelte'

  interface Props {
    levels: number[]
    onChanged: () => void
    onClose: () => void
  }
  let { levels, onChanged, onClose }: Props = $props()

  const states = $derived(grammarStates.value ?? {})

  const name = (level: number) => (level === 1 ? 'HSK 1' : `HSK 1 to ${level}`)

  function describe(level: number) {
    const changes = knowUpTo(level, chapters, states)
    if (!changes.length) return 'All known already'
    const learning = changes.filter(({ id }) => states[id]).length
    return `Marks ${changes.length} points as known${learning ? `, ${learning} of them in learning` : ''}`
  }

  async function know(level: number) {
    const changes = knowUpTo(level, chapters, states)
    const undo = undoOf(states, changes)
    onChanged()
    if (await changeGrammarStates(changes))
      toaster.success({
        title: `${changes.length} points marked as known`,
        action: { label: 'Undo', onClick: () => changeGrammarStates(undo) },
      })
  }
</script>

<ChoiceSheet
  title="I know the grammar of"
  options={levels.map((level) => ({
    value: level,
    label: name(level),
    detail: describe(level),
  }))}
  onChoose={know}
  {onClose}
/>
