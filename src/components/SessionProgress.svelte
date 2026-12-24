<!-- Milestones reached in this session, and the week if the user has a plan for it. -->
<script lang="ts">
  import { firstSavedAt } from '@/lib/flashcard/highlights'
  import type { Session } from '@/lib/flashcard/session'
  import { reachedSince } from '@/lib/statistics/progress-texts'
  import type { ProgressDto } from '@/server/api/statistics/statistics.schema'
  import { Sprout } from '@lucide/svelte'
  import WeekDots from './WeekDots.svelte'

  interface Props {
    progress: NonNullable<ProgressDto.Output['progress']>
    session: Session
  }
  let { progress, session }: Props = $props()

  const milestones = $derived.by(() => {
    const since = firstSavedAt(session)
    return since ? reachedSince(progress.milestones, since) : []
  })
</script>

<div class="flex flex-col items-center gap-3 pt-6">
  {#each milestones as milestone (milestone)}
    <p
      class="animate-rise-in flex items-center gap-2 rounded-full bg-emerald-400/15 px-4 py-2"
    >
      <Sprout class="animate-pop-in size-5 shrink-0 text-emerald-400" />
      {milestone}
    </p>
  {/each}
  {#if progress.weeklyDays > 0}
    <WeekDots
      learned={progress.daysLearned.thisWeek}
      planned={progress.weeklyDays}
    />
  {/if}
</div>
