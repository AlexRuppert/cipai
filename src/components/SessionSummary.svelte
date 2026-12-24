<!-- What a finished session achieved, with the forgotten words for another look. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { findHighlights } from '@/lib/flashcard/highlights'
  import { LEVEL_COLORS, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import { summarize, type Session } from '@/lib/flashcard/session'
  import { withCorrection } from '@/stores/corrections'

  interface Props {
    session: Session
    isPractice?: boolean
    /** Also shows what got better. */
    isEncouraging?: boolean
  }
  let { session, isPractice = false, isEncouraging = false }: Props = $props()

  /** The others are only counted, to keep the way to the buttons short. */
  const MOVED_SHOWN = 4

  const { reviewed, forgotten } = $derived(summarize(session))
  const highlights = $derived(isEncouraging ? findHighlights(session) : null)
</script>

<div class="animate-rise-in grid w-full max-w-sm gap-4">
  <p class="text-center text-xl">
    {reviewed} word{reviewed === 1 ? '' : 's'}
    {isPractice ? 'practiced' : 'reviewed'}
  </p>
  {#if highlights?.moved.length}
    {const { moved } = $derived(highlights)}
    <ul
      class="flex flex-wrap justify-center gap-2"
      aria-label="Known better now"
    >
      {#each moved.slice(0, MOVED_SHOWN) as { id, charText, skill, level } (id)}
        <li
          class="flex min-w-0 items-center gap-2 rounded-full bg-surface-500/10 px-3 py-1"
        >
          <span
            class={[
              'animate-pop-in size-2 shrink-0 rounded-full',
              LEVEL_COLORS[level],
            ]}
          ></span>
          <span class="min-w-0 truncate">
            {charText}{skill ? `: ${skill}` : ''}
            <span class="text-sm opacity-70">is now {LEVEL_NAMES[level]}</span>
          </span>
        </li>
      {/each}
      {#if moved.length > MOVED_SHOWN}
        <li class="px-1 py-1 text-sm opacity-70">
          and {moved.length - MOVED_SHOWN} more moved up
        </li>
      {/if}
    </ul>
  {/if}
  {#each highlights?.notes as note (note)}
    <p class="text-center text-sm">{note}</p>
  {/each}
  {#if forgotten.length > 0}
    <div class="grid gap-2">
      <p class="text-sm opacity-70">Forgotten: {forgotten.length}</p>
      <ul class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10">
        {#each forgotten as { id, phrase } (id)}
          <li class="px-3 py-2">
            <span class="text-lg">{phrase.charText}</span>
            <span class="ml-1 opacity-70">
              {convertPinyinToToneMarks(phrase.pinyinText)}
            </span>
            <span class="block truncate text-sm opacity-60">
              {withCorrection(phrase).definitions?.join(' / ')}
            </span>
          </li>
        {/each}
      </ul>
    </div>
  {:else if reviewed > 0}
    <p class="text-center text-sm opacity-70">You remembered all of them.</p>
  {/if}
</div>
