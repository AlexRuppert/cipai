<!-- Chooses skills. -->
<script lang="ts">
  import { SKILL_NAMES, type Skill } from '@/lib/flashcard/directions'
  import { SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import { toggleSkill } from '@/lib/flashcard/skills'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    skills: Skill[]
    label: string
    /** Otherwise the last one stays on. */
    canBeEmpty?: boolean
    onChange: (skills: Skill[]) => void
  }
  let { skills, label, canBeEmpty = false, onChange }: Props = $props()

  function toggle(skill: Skill) {
    const next = toggleSkill(skills, skill)
    if (next.length || canBeEmpty) onChange(next)
  }
</script>

<div class="flex flex-wrap gap-x-1.5" role="group" aria-label={label}>
  {#each SKILL_NAMES as name (name)}
    {const Icon = $derived(SKILL_ICONS[name])}
    <FilterChip isOn={skills.includes(name)} onclick={() => toggle(name)}>
      <Icon class="size-4" />
      {name}
    </FilterChip>
  {/each}
</div>
