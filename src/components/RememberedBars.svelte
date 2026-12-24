<!-- The share remembered in each skill, next to the retention that the user chose. -->
<script lang="ts">
  import { SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import type { Remembered } from '@/lib/statistics/statistics'
  import { describeRemembered } from '@/lib/statistics/texts'

  interface Props {
    skills: Remembered[]
    retention: number
  }
  let { skills, retention }: Props = $props()

  const percent = (share: number) => `${Math.round(share * 100)}%`
</script>

<ul class="grid gap-4 pt-1">
  {#each skills as skill (skill.skill)}
    {const Icon = $derived(SKILL_ICONS[skill.skill])}
    {const { share, text } = $derived(describeRemembered(skill, retention))}
    <li class="grid gap-1.5">
      <p class="flex items-center gap-1.5 text-sm">
        <Icon class="size-4 opacity-60" />
        <span class="grow">{skill.skill}</span>
        {#if share !== null}
          <span class="font-medium tabular-nums">{percent(share)}</span>
        {/if}
      </p>
      {#if share !== null}
        <div
          class="relative h-3 rounded-r bg-surface-500/20"
          aria-hidden="true"
        >
          <div
            class="h-full rounded-r bg-primary-400"
            style:width={percent(share)}
          ></div>
          <div
            class="absolute -inset-y-1 w-0.5 bg-surface-100"
            style:left={percent(retention)}
          ></div>
        </div>
      {/if}
      <p class="text-xs opacity-70">{text}</p>
    </li>
  {/each}
</ul>
