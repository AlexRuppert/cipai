<!-- Turns skills on or off for many words. Open for as long as it exists. -->
<script lang="ts">
  import { SKILL_NAMES, type Skill } from '@/lib/flashcard/directions'
  import { listSkills } from '@/lib/flashcard/skills'
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte'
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

<Dialog
  open
  onOpenChange={({ open }) => {
    if (!open) onClose()
  }}
>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50" />
    <Dialog.Positioner
      class="fixed inset-0 z-50 flex items-end justify-center p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:items-center"
    >
      <Dialog.Content
        class="animate-rise-in card flex w-full max-w-md flex-col gap-3 bg-surface-100-900 p-4 shadow-xl"
      >
        <Dialog.Title class="text-base font-medium">
          Skills to practice in {words}
        </Dialog.Title>
        <Dialog.Description class="text-sm opacity-70">
          This replaces the choice on each of these words. What you learned is
          kept, also for skills that are turned off. At least one stays on.
        </Dialog.Description>
        <SkillChips
          {skills}
          label="Skills to practice"
          onChange={(next) => (skills = next)}
        />
        <div class="flex gap-2">
          <Dialog.CloseTrigger class="btn preset-tonal h-11">
            Cancel
          </Dialog.CloseTrigger>
          <button
            type="button"
            class="btn preset-filled-primary-500 h-auto min-h-11 min-w-0 flex-1 whitespace-normal"
            disabled={isSaving}
            onclick={apply}
          >
            Practice {skills.length === 1 ? 'only ' : ''}{listSkills(skills)}
          </button>
        </div>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>
