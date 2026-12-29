<!-- How well a word is known and how its reviews went, to look at during a review. Open for as long as it exists. -->
<script lang="ts">
  import { skillsTurnedOn } from '@/lib/flashcard/skills'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import BottomSheet from './BottomSheet.svelte'
  import SkillDetails from './SkillDetails.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    onClose: () => void
  }
  let { flashcard, onClose }: Props = $props()
</script>

<BottomSheet
  title={`History of ${flashcard.phrase.charText}`}
  isFromMenu
  {onClose}
>
  <div class="grid gap-3 text-sm">
    <SkillDetails {flashcard} skillsOn={skillsTurnedOn(flashcard.directions)} />
  </div>
</BottomSheet>
