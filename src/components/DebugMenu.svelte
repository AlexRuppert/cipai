<script lang="ts">
  import { DebugApi, type DebugSchedule } from '@/lib/api/debug'
  import ConfirmButton from './ConfirmButton.svelte'
  import { Bug, History } from '@lucide/svelte'
  import { Popover, Portal } from '@skeletonlabs/skeleton-svelte'

  interface Props {
    /** Called after the user's cards have changed. */
    onChanged: () => void
  }
  let { onChanged }: Props = $props()

  const STEPS = [
    { label: 'Next due', days: 'next-due' },
    { label: '+1 day', days: 1 },
    { label: '+7 days', days: 7 },
  ] as const

  let schedule = $state<DebugSchedule | null>(null)
  let canRestore = $state<boolean>(false)
  let isAdvancing = $state<boolean>(false)

  async function refresh() {
    ;({ schedule, canRestore } = await DebugApi.status())
  }

  refresh()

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
  <Popover onOpenChange={({ open }) => open && refresh()}>
    <Popover.Trigger
      class="btn-icon hover:preset-tonal size-10 text-warning-500"
      aria-label="Debug tools"
    >
      <Bug class="size-6" />
    </Popover.Trigger>
    <Portal>
      <Popover.Positioner>
        <Popover.Content
          class="z-50 rounded-xl border border-dashed border-warning-500 bg-surface-50-950 p-4 text-sm shadow-lg flex flex-col gap-3"
        >
          <p class="font-medium">Debug: let time pass</p>
          <p class="opacity-70">
            {schedule.dueNow} answers due now{#if schedule.nextDueInDays !== null},
              next in {schedule.nextDueInDays.toFixed(2)} days{/if}
          </p>
          <div class="flex gap-2">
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
        </Popover.Content>
      </Popover.Positioner>
    </Portal>
  </Popover>
{/if}
