<!-- The grammar points that a text by AI should use: those in learning at hand, all others in a sheet. -->
<script lang="ts">
  import { entryOf, isWritten } from '@/lib/grammar/catalogue'
  import { MAX_GRAMMAR_POINTS } from '@/lib/reader/text-wishes'
  import { grammarStates, loadGrammarStates } from '@/stores/grammar'
  import Plus from '@lucide/svelte/icons/plus'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import ActionButton from './ActionButton.svelte'
  import BottomSheet from './BottomSheet.svelte'
  import FilterChip from './FilterChip.svelte'
  import LoadFailed from './LoadFailed.svelte'
  import LoadingBar from './LoadingBar.svelte'

  interface Props {
    /** Ids of points. */
    chosen: string[]
    onChange: (chosen: string[]) => void
  }
  let { chosen, onChange }: Props = $props()

  /** More would be a list to search in, which the sheet is for. */
  const MAX_OFFERED = 4

  if (!grammarStates.value) loadGrammarStates()

  let isOpen = $state<boolean>(false)
  // svelte-ignore state_referenced_locally -- those chosen later are added below
  /** They stay when they are turned off, so that no chip jumps under the finger. */
  let wereChosen = $state.raw<string[]>(chosen)

  const isFull = $derived(chosen.length >= MAX_GRAMMAR_POINTS)
  const learning = $derived(
    Object.entries(grammarStates.value ?? {})
      .filter(([id, state]) => state === 'learning' && isWritten(id))
      .map(([id]) => id)
      .slice(0, MAX_OFFERED),
  )
  const offered = $derived([...new Set([...learning, ...wereChosen])])

  function toggle(id: string) {
    if (chosen.includes(id)) return onChange(chosen.filter((c) => c !== id))
    if (isFull) return
    if (!wereChosen.includes(id)) wereChosen = [...wereChosen, id]
    onChange([...chosen, id])
  }
</script>

{#each offered as id (id)}
  {const isOn = $derived(chosen.includes(id))}
  <FilterChip {isOn} isDisabled={isFull && !isOn} onclick={() => toggle(id)}>
    <span class="max-w-56 truncate">{entryOf(id)?.title}</span>
  </FilterChip>
{/each}
<ActionButton label="Choose grammar points" onclick={() => (isOpen = true)}>
  <Plus class="size-4" />
  {offered.length ? 'More' : 'Choose'}
</ActionButton>

{#if isOpen}
  <BottomSheet
    title={`Grammar for the text, up to ${MAX_GRAMMAR_POINTS}`}
    onClose={() => (isOpen = false)}
  >
    <svelte:boundary>
      {const { default: GrammarPointList } =
        await import('./GrammarPointList.svelte')}
      <GrammarPointList {chosen} {isFull} onToggle={toggle} />
      {#snippet pending()}<LoadingBar />{/snippet}
      {#snippet failed()}<LoadFailed />{/snippet}
    </svelte:boundary>
    {#snippet footer()}
      <Dialog.CloseTrigger class="btn preset-filled-primary-500 h-11 flex-1">
        {chosen.length ? `Done, ${chosen.length} chosen` : 'Done'}
      </Dialog.CloseTrigger>
    {/snippet}
  </BottomSheet>
{/if}
