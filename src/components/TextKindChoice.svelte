<!-- What kind of text AI writes: a few at hand, all others in a menu. -->
<script lang="ts">
  import {
    KINDS,
    QUICK_KINDS,
    TextKinds,
    type TextKind,
  } from '@/lib/reader/text-wishes'
  import ActionButton from './ActionButton.svelte'
  import ChipSection from './ChipSection.svelte'
  import ChoiceSheet from './ChoiceSheet.svelte'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    kind: TextKind
    onChange: (kind: TextKind) => void
  }
  let { kind, onChange }: Props = $props()

  let isOpen = $state<boolean>(false)
  // svelte-ignore state_referenced_locally -- another one is set when it is chosen
  /** From the menu. It stays when another kind is chosen, so that no chip jumps. */
  let extra = $state<TextKind | undefined>(
    QUICK_KINDS.includes(kind) ? undefined : kind,
  )

  const offered = $derived(extra ? [...QUICK_KINDS, extra] : QUICK_KINDS)
  const options = TextKinds.map((value) => ({
    value,
    label: KINDS[value].label,
    detail: KINDS[value].detail,
  }))

  function choose(chosen: TextKind) {
    if (!QUICK_KINDS.includes(chosen)) extra = chosen
    onChange(chosen)
  }
</script>

<ChipSection title="Kind">
  {#each offered as value (value)}
    <FilterChip isOn={kind === value} onclick={() => onChange(value)}>
      {KINDS[value].label}
    </FilterChip>
  {/each}
  <ActionButton label="More kinds" onclick={() => (isOpen = true)}>
    More
  </ActionButton>
</ChipSection>

{#if isOpen}
  <ChoiceSheet
    title="Kind of text"
    {options}
    value={kind}
    onChoose={choose}
    onClose={() => (isOpen = false)}
  />
{/if}
