<!--
  A Chinese sentence as all screens show it: small pinyin, marked words, the translation right below, and
  at the side hearing it, copying it and searching for it. Its text cannot be selected, because the
  words are buttons and the pinyin stands between them.
-->
<script lang="ts" generics="T extends MarkedWord">
  import { groupWords, joinWords, type MarkedWord } from '@/lib/grammar/grammar'
  import { GRAMMAR_MARKS } from '@/lib/grammar/marks'
  import { getVoicePlace } from '@/lib/speech/place'
  import { awaitedText, readAloud } from '@/lib/speech/tts'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import type { Snippet } from 'svelte'
  import CopyButton from './CopyButton.svelte'

  interface Props {
    words: T[]
    word: Snippet<[T]>
    translation?: string
    /** Instead of the plain translation. */
    children?: Snippet
    /** Then it cannot be heard. */
    isWrong?: boolean
  }
  let {
    words,
    word: wordElement,
    translation,
    children,
    isWrong = false,
  }: Props = $props()

  const place = getVoicePlace('sentences')
  const text = $derived(joinWords(words))
  const pinyin = $derived(words.flatMap(({ pinyin }) => pinyin || []).join(' '))
</script>

<div class="flex items-start">
  <div class="min-w-0 flex-1">
    <div lang="zh" class="flex flex-wrap items-start gap-x-1 gap-y-2 py-1">
      {#each groupWords(words) as { words: group, kind, label, after }}
        <span class="flex max-w-full items-start">
          <span class="inline-flex min-w-0 flex-col items-center">
            <span
              class={[
                'inline-flex items-start gap-1 px-0.5',
                kind && GRAMMAR_MARKS[kind],
              ]}
            >
              {#each group as word}{@render wordElement(word)}{/each}
            </span>
            {#if label}
              <span
                class="pt-0.5 text-[0.65rem] leading-none opacity-60"
                lang="en"
              >
                {label}
              </span>
            {/if}
          </span>
          {#if after}
            <span class="text-[1.5rem] leading-none opacity-70">{after}</span>
          {/if}
        </span>
      {/each}
    </div>
    {#if children}
      {@render children()}
    {:else if translation}
      <p class="opacity-80">{translation}</p>
    {/if}
  </div>
  <!-- below each other only where the translation gives them the height -->
  <div
    class={[
      'flex shrink-0',
      (children || translation) && !isWrong && '-my-1 flex-col',
    ]}
  >
    {#if !isWrong}
      <button
        type="button"
        class={[
          'btn-icon size-11 shrink-0',
          awaitedText.value === text && 'animate-awaited',
        ]}
        aria-label="Read the sentence aloud"
        title="Read the sentence aloud"
        onclick={() => readAloud({ text, words, place })}
      >
        <AudioLines class="size-5" />
      </button>
    {/if}
    <CopyButton charText={text} pinyinText={pinyin} class="opacity-60" />
  </div>
</div>
