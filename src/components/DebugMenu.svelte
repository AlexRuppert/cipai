<script lang="ts">
  import { DebugApi, type DebugSchedule } from '@/lib/api/debug'
  import ConfirmButton from './ConfirmButton.svelte'
  import Bug from '@lucide/svelte/icons/bug'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import History from '@lucide/svelte/icons/history'
  import { prefersReducedMotion } from 'svelte/motion'
  import { slide } from 'svelte/transition'

  interface Props {
    /** The status is read again each time the menu around it is shown. */
    isShown: boolean
    /** Called after the user's cards have changed. */
    onChanged: () => void
  }
  let { isShown, onChanged }: Props = $props()

  const STEPS = [
    { label: 'Next due', days: 'next-due' },
    { label: '+1 day', days: 1 },
    { label: '+7 days', days: 7 },
  ] as const

  let schedule = $state<DebugSchedule | null>(null)
  let canRestore = $state<boolean>(false)
  let isExpanded = $state<boolean>(false)
  let isAdvancing = $state<boolean>(false)

  async function refresh() {
    ;({ schedule, canRestore } = await DebugApi.status())
  }

  // before the menu is first shown, so that the entry does not pop in later
  refresh()

  function handleShownChange(isShown: boolean) {
    if (isShown) refresh()
    else isExpanded = false
  }

  $effect(() => handleShownChange(isShown))

  async function advance(days: number | 'next-due') {
    isAdvancing = true
    const result = await DebugApi.advance(days)
    isAdvancing = false
    if (!result) return
    schedule = result
    onChanged()
  }

  async function restore() {
    const result = await DebugApi.restore()
    if (result) schedule = result
    return result !== null
  }
</script>

{#if schedule}
  <div class="flex flex-col">
    <button
      type="button"
      class="btn h-11 justify-start gap-3 text-warning-500 hover:preset-tonal"
      aria-expanded={isExpanded}
      onclick={() => (isExpanded = !isExpanded)}
    >
      <Bug class="size-5" />
      Debug tools
      <ChevronDown
        class={[
          'ml-auto size-4 transition-transform duration-150 motion-reduce:transition-none',
          isExpanded && 'rotate-180',
        ]}
      />
    </button>
    {#if isExpanded}
      <div
        transition:slide={{ duration: prefersReducedMotion.current ? 0 : 150 }}
      >
        <div class="flex flex-col gap-3 px-3 pt-1 pb-2 text-sm">
          <p class="font-medium">Let time pass</p>
          <p class="opacity-70">
            {schedule.dueNow} answers due now{#if schedule.nextDueInDays !== null},
              next in {schedule.nextDueInDays.toFixed(2)} days{/if}
          </p>
          <div class="flex flex-wrap gap-2">
            {#each STEPS as { label, days } (label)}
              <button
                type="button"
                class="btn preset-tonal-warning"
                disabled={isAdvancing}
                onclick={() => advance(days)}
              >
                {label}
              </button>
            {/each}
          </div>
          <p class="opacity-70">Moves only your own cards. No undo.</p>
          {#if canRestore}
            <ConfirmButton
              label="Restore test library"
              icon={History}
              title="Restore the test library?"
              description="All cards, tags and settings of this test account are replaced by the test words and their review history."
              confirmLabel="Restore"
              onConfirm={restore}
              onDone={onChanged}
            />
          {/if}
        </div>
      </div>
    {/if}
  </div>
{/if}
