<!-- Which of the saved texts is heard, from where, and what AI can add to it. -->
<script lang="ts">
  import { ReaderApi } from '@/lib/api/reader'
  import { count } from '@/lib/count'
  import { goRoute } from '@/routes'
  import type { WalkingDto } from '@/server/api/walking/walking.schema'
  import { savedTexts } from '@/stores/reader'
  import { forgetDeletedText, walk } from '@/stores/walking'
  import BookOpen from '@lucide/svelte/icons/book-open'
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw'
  import ActionButton from './ActionButton.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import Notice from './Notice.svelte'
  import PrepareWalkText from './PrepareWalkText.svelte'
  import ReaderTextCard from './ReaderTextCard.svelte'

  interface Props {
    /** The chosen one; null while it is loaded. */
    text: WalkingDto.Text | null
    /** The number of the sentence that comes next, from 0. */
    first: number
    /** Opens the list of texts. */
    onChoose: () => void
    onFromStart: () => void
    /** AI has added translations. */
    onPrepared: () => void
  }
  let { text, first, onChoose, onFromStart, onPrepared }: Props = $props()

  let hasFailed = $state<boolean>(false)
  const texts = $derived(savedTexts.value)
  const chosen = $derived(texts?.find(({ id }) => id === walk.value.textId))
  const sentences = $derived(text?.sentences ?? [])
  const missing = $derived(
    sentences.filter(({ translation }) => !translation).length,
  )
  /** With a translation that the English voice cannot say. */
  const unsaid = $derived(
    sentences.filter(
      ({ translation, signs }) => translation && !signs.translation,
    ).length,
  )

  async function load() {
    hasFailed = false
    const loaded = await ReaderApi.getTexts()
    if (loaded) {
      savedTexts.value = loaded
      forgetDeletedText(loaded)
    }
    hasFailed = !loaded
  }
  load()
</script>

{#if chosen}
  <div class="-mb-2">
    <ReaderTextCard
      title={chosen.heading}
      excerpt={chosen.excerpt}
      saved={chosen}
      isCurrent={false}
      onOpen={onChoose}
    />
  </div>
  <div class="flex flex-wrap gap-1.5">
    <ActionButton onclick={onChoose}>
      <BookOpen class="size-4" /> Other text
    </ActionButton>
    {#if first}
      <ActionButton onclick={onFromStart}>
        <RotateCcw class="size-4" /> From the start
      </ActionButton>
    {/if}
  </div>
  {#if text}
    <div class="grid gap-1">
      <p role="status">
        {#if !sentences.length}
          The voice cannot read this text.
        {:else if first}
          Goes on with sentence {first + 1} of {sentences.length}.
        {:else}
          {count(sentences.length, 'sentence')}.
        {/if}
      </p>
      <p class="text-sm">
        {#if sentences.length && !missing}
          After each sentence, you have time to understand it, and then hear the
          translation.
        {:else if missing}
          {missing === sentences.length
            ? 'It has no translations yet, so each sentence comes twice.'
            : `${count(missing, 'sentence')} without a translation ${missing === 1 ? 'comes' : 'come'} twice.`}
          AI can add what is missing.
        {/if}
        {#if unsaid}
          The voice cannot say the translation of {count(unsaid, 'sentence')},
          so you hear the Chinese twice.
        {/if}
        {#if text.leftOut}
          {count(text.leftOut, 'sentence')} with something that the voice cannot read,
          such as Latin letters, {text.leftOut === 1 ? 'is' : 'are'} left out.
        {/if}
      </p>
    </div>
    {#if missing}
      <PrepareWalkText textId={chosen.id} {onPrepared} />
    {/if}
  {/if}
{:else if texts?.length}
  <Notice
    text="Choose one of your texts to hear it."
    action="Choose a text"
    onAction={onChoose}
  />
{:else if texts}
  <Notice
    text="You have no saved texts yet."
    action="Open the reader"
    onAction={() => goRoute('/reader')}
  />
{:else if hasFailed}
  <Notice
    text="Your texts could not be loaded."
    action="Try again"
    onAction={load}
  />
{:else}
  <LoadingBar />
{/if}
