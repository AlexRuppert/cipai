<!-- The missions on this device, to continue or to read again. Empty without any. -->
<script lang="ts">
  import { count } from '@/lib/count'
  import {
    answersOf,
    MAX_ANSWERS,
    stepOf,
    type Mission,
  } from '@/lib/missions/mission'
  import { missions } from '@/stores/missions'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'

  function stateOf(mission: Mission) {
    const step = stepOf(mission)
    if (step === 'dialogue') return 'Not started'
    return step === 'result'
      ? `Done, ${count(mission.review?.corrections.length ?? 0, 'correction')}`
      : `${answersOf(mission)} of ${MAX_ANSWERS} answers`
  }
</script>

{#if missions.value.length}
  <section class="grid grid-cols-[minmax(0,1fr)] gap-2 pt-3">
    <h2 class="heading text-lg">Your last missions</h2>
    <ul class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10">
      {#each missions.value as mission (mission.id)}
        <li>
          <a
            href={`#/lists/mission/${mission.id}`}
            class="flex min-h-14 items-center gap-3 py-2 pl-3.5"
          >
            <span class="min-w-0 flex-1">
              <span class="block">{mission.goal}</span>
              <span class="block text-sm text-secondary-300">
                {stateOf(mission)}
              </span>
            </span>
            <span class="flex size-11 items-center justify-center">
              <ChevronRight class="size-5 opacity-60" />
            </span>
          </a>
        </li>
      {/each}
    </ul>
  </section>
{/if}
