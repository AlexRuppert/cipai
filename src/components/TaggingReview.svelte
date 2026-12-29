<!-- What AI proposes for many words, to turn off what does not fit before it is saved. -->
<script lang="ts">
  import { count } from '@/lib/count'
  import { tagLabel } from '@/lib/tags/arrange-tags'
  import {
    chosenOf,
    choiceKey,
    countWords,
    type Proposal,
  } from '@/lib/tags/tagging'
  import {
    applyTagging,
    bulkTagging,
    continueTagging,
    discardTagging,
    proposalsOf,
    stopTagging,
    toggleChoice,
  } from '@/stores/bulk-tagging'
  import BottomSheet from './BottomSheet.svelte'
  import Disclosure from './Disclosure.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import { toaster } from './Toaster.svelte'
  import WordLines from './WordLines.svelte'

  interface Props {
    run: NonNullable<typeof bulkTagging.value>
    onApplied: () => void
    onClose: () => void
  }
  let { run, onApplied, onClose }: Props = $props()

  const proposals = $derived(proposalsOf(run))
  const chosen = $derived(chosenOf(proposals, run.off))
  const chosenCount = $derived(countWords(chosen))
  const askedCount = $derived(run.words.length - run.left.length)
  const missedCount = $derived(askedCount - countWords(proposals))

  const chosenIn = (tag: Proposal) =>
    chosen.find(({ name }) => name === tag.name)?.words.length ?? 0

  async function apply() {
    const words = await applyTagging()
    if (words === null) return
    toaster.success({ title: `Tagged ${count(words, 'word')}` })
    onApplied()
    onClose()
  }

  function discard() {
    discardTagging()
    onClose()
  }
</script>

<BottomSheet title={run.isBusy ? 'AI chooses tags' : 'Tags by AI'} {onClose}>
  {#if run.isBusy}
    <LoadingBar />
    <p class="pb-2 text-sm opacity-70" role="status">
      {run.isStopping
        ? 'Stopping after these words…'
        : `${askedCount} of ${count(run.words.length, 'word')}. You can close this meanwhile.`}
    </p>
  {:else}
    {#if run.error}
      <p class="animate-rise-in text-sm text-error-400" role="alert">
        {run.error}
      </p>
    {/if}
    {#if run.left.length}
      <div class="flex min-h-11 items-center gap-2">
        <p class="flex-1 text-sm opacity-70">
          {count(run.left.length, 'word')} not asked about yet.
        </p>
        <button
          type="button"
          class="btn preset-tonal h-11 text-sm"
          disabled={run.isSaving}
          onclick={continueTagging}
        >
          Continue
        </button>
      </div>
    {/if}
    {#if !proposals.length && askedCount}
      <p class="py-4 text-center opacity-70">No tag fits these words well.</p>
    {/if}
    <ul>
      {#each proposals as tag (tag.name)}
        {const isOff = $derived(run.off.has(choiceKey(tag)))}
        <li class="flex items-start border-b border-surface-500/20">
          <label class="grid size-11 shrink-0 place-items-center">
            <input
              type="checkbox"
              class="checkbox size-5"
              checked={!isOff}
              onchange={() => toggleChoice(choiceKey(tag))}
              aria-label={tag.name}
            />
          </label>
          <div
            class={[
              'min-w-0 flex-1 transition-opacity motion-reduce:transition-none',
              isOff && 'opacity-50',
            ]}
          >
            <Disclosure>
              {#snippet summary()}
                <span class="flex items-center gap-2">
                  <span
                    class="size-3 shrink-0 rounded-full"
                    style:background-color={tag.color}
                    aria-hidden="true"
                  ></span>
                  <span class="truncate">
                    {tagLabel(tag)}
                  </span>
                  {#if tag.isNew}
                    <span class="text-xs text-violet-200">new</span>
                  {/if}
                  <span class="ml-auto text-sm tabular-nums opacity-60">
                    {isOff ? tag.words.length : chosenIn(tag)}
                  </span>
                </span>
              {/snippet}
              <ul class="pb-2">
                {#each tag.words as word (word.id)}
                  <li
                    class="[contain-intrinsic-height:3.5rem] [content-visibility:auto]"
                  >
                    <label
                      class="flex min-h-14 cursor-pointer items-center gap-3 px-2 py-1"
                    >
                      <input
                        type="checkbox"
                        class="checkbox size-5 shrink-0"
                        disabled={isOff}
                        checked={!run.off.has(choiceKey(tag, word))}
                        onchange={() => toggleChoice(choiceKey(tag, word))}
                      />
                      <WordLines
                        word={{ ...word, definitions: [word.meaning] }}
                      />
                    </label>
                  </li>
                {/each}
              </ul>
            </Disclosure>
          </div>
        </li>
      {/each}
    </ul>
    {#if proposals.length && missedCount}
      <p class="py-2 text-sm opacity-60">
        {count(missedCount, 'word')} without a fitting tag.
      </p>
    {/if}
  {/if}
  {#snippet footer()}
    {#if run.isBusy}
      <button
        type="button"
        class="btn preset-tonal h-11 flex-1"
        disabled={run.isStopping}
        onclick={stopTagging}
      >
        Stop
      </button>
    {:else}
      <button
        type="button"
        class="btn preset-tonal h-11"
        disabled={run.isSaving}
        onclick={discard}
      >
        Discard
      </button>
      <button
        type="button"
        class="btn preset-filled-primary-500 h-11 min-w-0 flex-1"
        disabled={!chosenCount || run.isSaving}
        onclick={apply}
      >
        Tag {count(chosenCount, 'word')}
      </button>
    {/if}
  {/snippet}
</BottomSheet>
