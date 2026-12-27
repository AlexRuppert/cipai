<!-- Puts a grammar point into learning or marks it as known. A second tap makes it new again. -->
<script lang="ts" module>
  import type { GrammarState } from '@/lib/grammar/states'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import GraduationCap from '@lucide/svelte/icons/graduation-cap'

  /** Also for the filter, which explains the icons. */
  export const GRAMMAR_STATES = {
    learning: {
      label: 'Learning',
      icon: GraduationCap,
      on: 'text-primary-300',
    },
    known: { label: 'Known', icon: CircleCheck, on: 'text-success-400' },
  } as const satisfies Record<GrammarState, object>
</script>

<script lang="ts">
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import type { CatalogueEntry } from '@/lib/grammar/grammar'
  import { changeGrammarStates, grammarStates } from '@/stores/grammar'

  interface Props {
    entry: CatalogueEntry
    onChanged?: () => void
  }
  let { entry, onChanged }: Props = $props()

  const current = $derived(grammarStates.value?.[entry.id])

  /** In the suggestion, the next point appears where this one was tapped. */
  const isDoubleTap = createDoubleTapGuard()

  function choose(state: GrammarState) {
    if (isDoubleTap()) return
    onChanged?.()
    changeGrammarStates([
      { id: entry.id, state: current === state ? null : state },
    ])
  }
</script>

<div class="flex shrink-0" role="group" aria-label={`State of ${entry.title}`}>
  {#each Object.entries(GRAMMAR_STATES) as [name, { label, icon: Icon, on }] (name)}
    {const isOn = $derived(current === name)}
    <button
      type="button"
      class="btn-icon size-11"
      aria-pressed={isOn}
      aria-label={label}
      title={label}
      disabled={!grammarStates.value}
      onclick={() => choose(name as GrammarState)}
    >
      <Icon
        class={[
          'size-5 transition-[color,opacity,scale] duration-150 motion-reduce:transition-none',
          isOn ? `scale-110 ${on}` : 'opacity-40',
        ]}
      />
    </button>
  {/each}
</div>
