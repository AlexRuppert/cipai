<!-- The days learned this week, next to those the user planned. -->
<script lang="ts">
  import { describeWeek } from '@/lib/statistics/progress-texts'

  interface Props {
    learned: number
    /** 0 without a plan. */
    planned: number
  }
  let { learned, planned }: Props = $props()
</script>

<p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
  {#if planned > 0}
    <span class="flex gap-1.5" aria-hidden="true">
      {#each { length: Math.max(learned, planned) }, i (i)}
        <span
          class={[
            'size-2.5 rounded-full',
            i < learned ? 'animate-pop-in bg-emerald-400' : 'bg-surface-500/40',
          ]}
        ></span>
      {/each}
    </span>
  {/if}
  {describeWeek(learned, planned)}
</p>
