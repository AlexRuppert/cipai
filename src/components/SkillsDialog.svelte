<!-- Turns skills on or off for many words. Open for as long as it exists. -->
<script lang="ts">
  import { SKILL_NAMES, type Skill } from '@/lib/flashcard/directions'
  import { listSkills } from '@/lib/flashcard/skills'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import BottomSheet from './BottomSheet.svelte'
  import SkillChips from './SkillChips.svelte'

  interface Props {
    /** How many words will change. */
    total: number
    /** Returns whether it worked. If not, the dialog stays open to try again. */
    onApply: (skills: Skill[]) => Promise<boolean>
    onClose: () => void
  }
  let { total, onApply, onClose }: Props = $props()

  let skills = $state.raw<Skill[]>([...SKILL_NAMES])
  let isSaving = $state<boolean>(false)
  const words = $derived(`${total} ${total === 1 ? 'word' : 'words'}`)

  async function apply() {
    isSaving = true
    const succeeded = await onApply(skills)
    isSaving = false
    if (succeeded) onClose()
  }
</script>

<BottomSheet title={`Skills for ${words}`} {onClose}>
  <Dialog.Description class="pb-1 text-sm opacity-70">
    Replaces the choice on each of these words. What you learned is kept.
  </Dialog.Description>
  <SkillChips {skills} label="Skills" onChange={(next) => (skills = next)} />
  {#snippet footer()}
    <Dialog.CloseTrigger class="btn preset-tonal h-11">
      Cancel
    </Dialog.CloseTrigger>
    <button
      type="button"
      class="btn preset-filled-primary-500 h-auto min-h-11 min-w-0 flex-1 whitespace-normal"
      disabled={isSaving}
      onclick={apply}
    >
      Ask {skills.length === 1 ? 'only ' : ''}{listSkills(skills)}
    </button>
  {/snippet}
</BottomSheet>
