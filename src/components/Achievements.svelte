<!-- What the user has reached so far: only ever gains, and what comes next. -->
<script lang="ts">
  import { WORDS_PER_SEGMENT } from '@/lib/statistics/bamboo'
  import { describeMilestone } from '@/lib/statistics/progress-texts'
  import { count } from '@/lib/statistics/texts'
  import { goRoute } from '@/routes'
  import type { ProgressDto } from '@/server/api/statistics/statistics.schema'
  import { format } from 'date-fns'
  import Bamboo from './Bamboo.svelte'
  import WeekDots from './WeekDots.svelte'

  interface Props {
    progress: NonNullable<ProgressDto.Output['progress']>
  }
  let { progress }: Props = $props()

  const { milestones, daysLearned, weeklyDays, shared } = $derived(progress)
  const mostKnown = $derived(
    milestones.find(({ kind }) => kind === 'words')?.best ?? 0,
  )
  const hasReached = $derived(milestones.some(({ reached }) => reached))
</script>

<section class="grid grid-cols-[minmax(0,1fr)] gap-3">
  <h2 class="text-lg font-medium">What you have achieved</h2>
  <Bamboo words={mostKnown} />
  <p class="text-sm opacity-70">
    {mostKnown > 0
      ? `The bamboo grows a segment with every ${WORDS_PER_SEGMENT} words you know, and keeps it when you forget one.`
      : 'Your bamboo starts to grow with the first word you know for a week.'}
  </p>
  {#if hasReached}
    <ul class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10">
      {#each milestones as { kind, reached, next } (kind)}
        {#if reached}
          <li class="flex items-baseline justify-between gap-3 px-3 py-2">
            <span>
              {describeMilestone(kind, reached.count)}
              <span class="block text-sm opacity-70">
                {format(reached.at, 'd MMM yyyy')}
              </span>
            </span>
            {#if next}
              <span class="shrink-0 text-sm opacity-70">next: {next}</span>
            {/if}
          </li>
        {/if}
      {/each}
    </ul>
  {/if}
  {#if daysLearned.ever > 0}
    <div class="flex flex-wrap items-center justify-between gap-x-4">
      <WeekDots learned={daysLearned.thisWeek} planned={weeklyDays} />
      {#if weeklyDays === 0}
        <button
          type="button"
          class="h-11 text-sm text-primary-400"
          onclick={() => goRoute('/settings')}
        >
          Choose a rhythm
        </button>
      {/if}
    </div>
    <p class="text-sm opacity-70">
      You have learned on {count(daysLearned.ever, 'day')} so far.
    </p>
  {/if}
  {#if shared}
    <p class="rounded-lg bg-surface-500/10 px-3 py-2 text-sm">
      <span class="mr-1 text-2xl">{shared.char}</span>
      is in {shared.count} of your words: {shared.words.join(
        ', ',
      )}{shared.count > shared.words.length ? ' …' : ''}
    </p>
  {/if}
</section>
