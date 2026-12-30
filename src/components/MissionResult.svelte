<!-- The end of a mission: up to three corrections, and the words that the user did not have. -->
<script lang="ts">
  import { findEntry } from '@/lib/grammar/grammar'
  import type { MissionReview } from '@/lib/missions/mission'
  import { LookedUp } from '@/lib/transfer/looked-up.svelte'
  import { saveUnsaved } from '@/lib/word-lists/save-unsaved'
  import { withEntriesByAi } from '@/lib/word-lists/suggested-words'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import AddableWord from './AddableWord.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import MainButton from './MainButton.svelte'
  import Notice from './Notice.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    goal: string
    review: MissionReview
    onRepeat: () => void
    onLeave: () => void
  }
  let { goal, review, onRepeat, onLeave }: Props = $props()

  const lookedUp = new LookedUp()
  let isAdding = $state<boolean>(false)

  const entries = $derived.by(() => {
    if (!lookedUp.isReady) return []
    const readingsOf = withEntriesByAi(review.lacking, lookedUp.readingsOf)
    return review.lacking.flatMap(
      ({ charText, pinyinText }) =>
        findEntry(
          { text: charText, pinyin: pinyinText },
          readingsOf(charText),
        ) ?? [],
    )
  })
  const addedKeys = $derived(
    new Set(
      entries
        .filter(({ hasFlashcards, isKnown }) => hasFlashcards || isKnown)
        .map(({ key }) => key),
    ),
  )

  const load = () => lookedUp.load(review.lacking.map((word) => word.charText))

  async function add(word: ReaderDto.Word) {
    if (isAdding) return
    isAdding = true
    const saved = await saveUnsaved([word], lookedUp, load)
    if (saved?.length) await lookedUp.add(saved, [])
    isAdding = false
  }

  load()
</script>

<TrainingStep label="Corrections">
  <p class="text-sm opacity-70">{goal}</p>
  <section class="grid gap-2">
    <h2 class="heading text-lg">Corrections</h2>
    {#each review.corrections as { said, better, why }}
      <div class="rounded-lg bg-surface-500/10 px-3.5 py-2.5">
        <p class="text-lg wrap-anywhere opacity-70" lang="zh">{said}</p>
        <p class="text-xl wrap-anywhere text-success-300" lang="zh">
          {better}
        </p>
        <p class="pt-1 text-sm">{@render aiBadge()} {why}</p>
      </div>
    {:else}
      <p>AI found nothing to correct.</p>
    {/each}
  </section>
  {#if review.lacking.length}
    <section>
      <h2 class="heading text-lg">Words you were missing</h2>
      {#if lookedUp.hasFailed}
        <Notice
          text="The words could not be looked up."
          action="Try again"
          onAction={load}
        />
      {/if}
      <ul class="divide-y divide-surface-500/20">
        {#each entries as word (word.key)}
          <AddableWord
            {word}
            {addedKeys}
            isDisabled={isAdding}
            onAdd={() => add(word)}
            onAdded={load}
          />
        {/each}
      </ul>
    </section>
  {/if}
  {#snippet actions()}
    <MainButton isSecond onclick={onRepeat}>Play again</MainButton>
    <MainButton onclick={onLeave}>Done</MainButton>
  {/snippet}
</TrainingStep>
