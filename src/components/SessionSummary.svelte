<!-- What a finished session achieved, with the forgotten words for another look. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { summarize, type Session } from '@/lib/flashcard/session'

  interface Props {
    session: Session
    isPractice?: boolean
  }
  let { session, isPractice = false }: Props = $props()

  const { reviewed, forgotten } = $derived(summarize(session))
</script>

<div class="animate-rise-in grid w-full max-w-sm gap-4">
  <p class="text-center text-xl">
    {reviewed} word{reviewed === 1 ? '' : 's'}
    {isPractice ? 'practiced' : 'reviewed'}
  </p>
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
              {phrase.definitions?.join(' / ')}
            </span>
          </li>
        {/each}
      </ul>
    </div>
  {:else if reviewed > 0}
    <p class="text-center text-sm opacity-70">You remembered all of them.</p>
  {/if}
</div>
