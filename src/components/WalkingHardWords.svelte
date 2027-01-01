<!-- The words that the user marked as hard on a walk, until they are removed, and practicing them. -->
<script lang="ts">
  import { planPath } from '@/lib/flashcard/session-plan'
  import { syncTraining } from '@/stores/training'
  import { hardWords, unmarkWord } from '@/stores/walking'
  import X from '@lucide/svelte/icons/x'
  import { push } from 'svelte-spa-router'
  import { toaster } from './Toaster.svelte'
  import WalkWords from './WalkWords.svelte'

  async function practice() {
    // the server chooses the words, so it has to know the marks
    if (await syncTraining())
      push(
        planPath({
          isPractice: true,
          only: { hard: true },
          names: ['Hard on a walk'],
        }),
      )
    else toaster.error({ title: 'No connection to your account' })
  }
</script>

<div class="flex items-center justify-between gap-2 pb-2 pl-3.5">
  <h2 class="heading">Marked as hard</h2>
  <button
    type="button"
    class="btn preset-tonal h-11 rounded-full"
    onclick={practice}
  >
    Practice
  </button>
</div>
<p class="pb-3 pl-3.5 text-sm">
  They stay here until you remove them. Practice leaves out words that are due
  now, because their review comes first.
</p>
<WalkWords keys={hardWords()}>
  {#snippet action(key, charText)}
    <button
      type="button"
      class="btn-icon size-11 shrink-0"
      aria-label={`Remove ${charText}`}
      title="Remove"
      onclick={() => unmarkWord(key)}
    >
      <X class="size-4 opacity-60" />
    </button>
  {/snippet}
</WalkWords>
