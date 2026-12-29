<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { ReviewItem } from '@/lib/flashcard/review'
  import { SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import { shortcutKey } from '@/lib/shortcuts'
  import { getVoicePlace } from '@/lib/speech/place'
  import { hasChineseVoice, readAloud } from '@/lib/speech/tts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { spokenTones } from '@/lib/tones/tones'
  import { withCorrections } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import { noteOf } from '@/stores/notes'
  import { userSettings } from '@/stores/user-settings'
  import type { Snippet } from 'svelte'
  import AudioButton from './AudioButton.svelte'
  import Card from './Card.svelte'
  import CardNote from './CardNote.svelte'
  import EntryButton from './EntryButton.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import Meanings from './Meanings.svelte'
  import NewCharacters from './NewCharacters.svelte'
  import OtherReadings from './OtherReadings.svelte'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import ToneContour from './ToneContour.svelte'

  interface Props extends CustomElement {
    item: ReviewItem
    isRevealed?: boolean
    /** The user has never seen the word, so the answer shows more to remember it by. */
    isFirstLook?: boolean
    /** Shown at the top instead of the skill. */
    label?: string
    onReveal?: () => void
    /** At the top, with the answer. */
    menu?: Snippet
  }

  let {
    item,
    isRevealed = false,
    isFirstLook = false,
    label,
    onReveal,
    menu,
    class: className,
    ...rest
  }: Props = $props()
  const place = getVoicePlace('review')

  let phrase = $derived(withExplanation(withCorrections(item.flashcard.phrase)))
  const tones = $derived(isFirstLook ? spokenTones(phrase) : null)
  const note = $derived(noteOf(item.flashcard))
  let hasVoice = $state<boolean>(true)
  const SkillIcon = $derived(SKILL_ICONS[item.skill])

  let isShown = true
  $effect(() => () => {
    isShown = false
  })

  /** Each step has its own card, so this runs once per prompt. */
  async function prepareAudio() {
    hasVoice = await hasChineseVoice(place)
    const isAudioPrompt =
      item.skill === 'Listen' && !userSettings.value.listenWithPinyin
    // Safari may ignore this until the first tap; the button always works
    if (isShown && isAudioPrompt && hasVoice && !isRevealed) play()
  }
  prepareAudio()

  function play() {
    readAloud({ text: phrase.charText, pinyin: phrase.pinyinText, place })
  }

  function handleKey(event: KeyboardEvent) {
    if (shortcutKey(event)?.toLowerCase() !== 'p') return
    // the sound must not give the answer away
    const isPrompt =
      item.skill === 'Listen' && !userSettings.value.listenWithPinyin
    if (isRevealed || isPrompt) play()
  }
</script>

<svelte:window onkeydown={handleKey} />

{#snippet hanzi()}
  <!-- a tap on a character opens its details, which must not give the answer away -->
  <div inert={!isRevealed}>
    <TextDisplay
      class={[
        'cursor-pointer grow',
        phrase.charText.length <= 4 ? 'text-4xl' : 'text-[1.6875rem]',
        phrase.charText.length <= 5 && 'place-content-center',
      ]}
      charText={phrase.charText}
      pinyinText={phrase.pinyinText}
      characterViewOptions={{
        showColor: isRevealed,
        showPinyin: isRevealed,
      }}
    />
  </div>
{/snippet}

{#snippet wordList(
  words: { charText: string; pinyinText: string; definitions: string[] }[],
)}
  <ul>
    {#each words as word (word.charText + word.pinyinText)}
      <li class="truncate">
        <span class="text-lg" lang="zh">{word.charText}</span>
        <span class="ml-1 opacity-70">
          {convertPinyinToToneMarks(word.pinyinText)}
        </span>
        <span class="ml-1 opacity-60">
          {word.definitions.join(' / ')}
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet pinyin()}
  <p class="text-2xl text-center font-light">
    {convertPinyinToToneMarks(phrase.pinyinText)}
  </p>
{/snippet}

<Card
  class={[
    'animate-rise-in rounded-lg overflow-hidden max-w-sm place-self-center w-full shrink-0',
    !isRevealed && 'cursor-pointer',
    className,
  ]}
  border
  onclick={isRevealed ? undefined : onReveal}
  {...rest}
>
  <p class="flex h-9 items-center gap-1.5 px-4 text-sm opacity-60">
    <SkillIcon class="size-4" />
    {label ?? item.skill}
    {#if isRevealed && phrase.source === 'LLM'}{@render aiBadge()}{/if}
  </p>
  <div class="px-4 pb-3">
    {#if item.skill === 'Speak'}
      <Meanings word={phrase} class="py-1! text-lg leading-6" />
    {:else if item.skill === 'Read' || isRevealed}
      {@render hanzi()}
    {:else if userSettings.value.listenWithPinyin || !hasVoice}
      {@render pinyin()}
    {:else}
      <AudioButton onPlay={play} />
    {/if}

    <div aria-live="polite">
      {#if isRevealed}
        <div class="absolute top-0 right-0 flex">
          <ReadButton
            class="size-11 text-secondary-200"
            charText={phrase.charText}
            pinyinText={phrase.pinyinText}
          />
          <EntryButton {phrase} class="text-secondary-200" />
          {@render menu?.()}
        </div>

        {#if tones}
          <ToneContour {tones} class="animate-rise-in mx-auto mt-1 h-7" />
        {/if}
        <hr class="hr py-1 mt-3 -mx-4 w-[calc(100%+2rem)]" />
        <div class="animate-rise-in">
          {#if item.skill === 'Speak'}
            {@render hanzi()}
          {:else}
            <Meanings word={phrase} class="py-1!" />
          {/if}
          {#if item.isNewWord}
            <OtherReadings word={phrase} class="pb-2" />
          {/if}
          {#if note}
            <CardNote flashcard={item.flashcard} {note} />
          {/if}
          {#if isFirstLook && item.introduction?.related.length}
            <div class="mt-1 border-t border-surface-500/20 pt-2 text-sm">
              <h3 class="heading text-sm">Words you know</h3>
              {@render wordList(item.introduction.related)}
            </div>
          {/if}
          {#if item.introduction?.characters.length}
            <NewCharacters
              characters={item.introduction.characters}
              flashcard={item.flashcard}
            />
          {/if}
          {#if item.similar?.length}
            <div class="mt-1 border-t border-surface-500/20 pt-2 text-sm">
              <p class="text-xs opacity-60">Easy to mix up with</p>
              {@render wordList(item.similar)}
            </div>
          {/if}
        </div>
      {/if}
    </div>
  </div>
</Card>
