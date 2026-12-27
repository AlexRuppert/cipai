<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { inPractice } from '@/lib/flashcard/directions'
  import { OFTEN_FORGOTTEN, timesForgotten } from '@/lib/flashcard/filter'
  import type { ReviewItem } from '@/lib/flashcard/review'
  import { SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import { shortcutKey } from '@/lib/shortcuts'
  import { hasChineseVoice, readAloud } from '@/lib/speech/tts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { openComparison } from '@/stores/comparison'
  import { withCorrections } from '@/stores/corrections'
  import { noteOf } from '@/stores/notes'
  import { userSettings } from '@/stores/user-settings'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import CalendarOff from '@lucide/svelte/icons/calendar-off'
  import GitCompareArrows from '@lucide/svelte/icons/git-compare-arrows'
  import Card from './Card.svelte'
  import CardNote from './CardNote.svelte'
  import CorrectButton from './CorrectButton.svelte'
  import { aiBadge, definitionsElement } from './InfoCard.svelte'
  import OtherReadings from './OtherReadings.svelte'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'

  interface Props extends CustomElement {
    item: ReviewItem
    isRevealed?: boolean
    /** Shown at the top instead of the skill. */
    label?: string
    onReveal?: () => void
    /** Offers, with the answer, to never ask this word again. */
    onExclude?: () => void
    isDisabled?: boolean
  }

  let {
    item,
    isRevealed = false,
    label,
    onReveal,
    onExclude,
    isDisabled = false,
    class: className,
    ...rest
  }: Props = $props()

  let phrase = $derived(withCorrections(item.flashcard.phrase))
  const note = $derived(noteOf(item.flashcard))
  /** It helps most with a word that does not stick. The library offers it for every word. */
  const isNoteOffered = $derived(
    timesForgotten(inPractice(item.flashcard.directions)) >= OFTEN_FORGOTTEN,
  )
  let hasVoice = $state<boolean>(true)
  const SkillIcon = $derived(SKILL_ICONS[item.skill])

  /** The second tap of a double tap on the card must not exclude the word or ask AI. */
  const isSecondTap = createDoubleTapGuard()
  function handleReveal() {
    isSecondTap()
    onReveal?.()
  }

  let isShown = true
  $effect(() => () => {
    isShown = false
  })

  /** Each step has its own card, so this runs once per prompt. */
  async function prepareAudio() {
    hasVoice = await hasChineseVoice()
    const isAudioPrompt =
      item.skill === 'Listen' && !userSettings.value.listenWithPinyin
    // Safari may ignore this until the first tap; the button always works
    if (isShown && isAudioPrompt && hasVoice && !isRevealed) play()
  }
  prepareAudio()

  function play() {
    readAloud(phrase.charText, phrase.pinyinText)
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
        phrase.charText.length <= 4 ? 'text-5xl' : 'text-4xl',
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

{#snippet pinyin()}
  <p class="text-3xl text-center font-light">
    {convertPinyinToToneMarks(phrase.pinyinText)}
  </p>
{/snippet}

{#snippet audio()}
  <button
    type="button"
    class="btn preset-tonal-secondary rounded-full size-24 mx-auto flex"
    aria-label="Play audio"
    onclick={(event) => {
      event.stopPropagation() // must not show the answer
      play()
    }}
  >
    <AudioLines class="size-12" />
  </button>
{/snippet}

<Card
  class={[
    'animate-rise-in rounded-lg overflow-hidden max-w-sm place-self-center w-full shrink-0',
    !isRevealed && 'cursor-pointer',
    className,
  ]}
  border
  onclick={isRevealed ? undefined : handleReveal}
  {...rest}
>
  <p class="flex h-10 items-center gap-1.5 px-4 text-sm opacity-60">
    <SkillIcon class="size-4" />
    {label ?? item.skill}
  </p>
  <div class="px-4 pb-4">
    {#if item.skill === 'Speak'}
      {@render definitionsElement(
        phrase.definitions,
        'py-2! text-xl leading-6',
      )}
    {:else if item.skill === 'Read' || isRevealed}
      {@render hanzi()}
    {:else if userSettings.value.listenWithPinyin || !hasVoice}
      {@render pinyin()}
    {:else}
      {@render audio()}
    {/if}

    <div aria-live="polite">
      {#if isRevealed}
        <ReadButton
          class="absolute right-0 top-0 size-11 text-secondary-200"
          charText={phrase.charText}
          pinyinText={phrase.pinyinText}
        />

        <hr class="hr py-2 mt-4 -mx-4 w-[calc(100%+2rem)]" />
        <div class="animate-rise-in">
          {#if item.skill === 'Speak'}
            {@render hanzi()}
          {:else}
            {@render definitionsElement(phrase.definitions, 'py-2!')}
          {/if}
          {#if item.isNewWord}
            <OtherReadings word={phrase} class="pb-2" />
          {/if}
          {#if note || isNoteOffered}
            <CardNote flashcard={item.flashcard} {note} />
          {/if}
          {#if onExclude}
            <button
              type="button"
              class="flex h-11 items-center gap-2 text-sm opacity-60"
              disabled={isDisabled}
              onclick={() => {
                if (!isSecondTap()) onExclude()
              }}
            >
              <CalendarOff class="size-4" />
              Exclude from review
            </button>
          {/if}
          {#if phrase.source === 'LLM'}
            <div class="-mr-2 -mb-2 flex items-center justify-between">
              {@render aiBadge()}
              <CorrectButton entry={phrase} />
            </div>
          {/if}
          {#if item.similar?.length}
            <div class="mt-3 border-t border-surface-500/20 pt-1 text-sm">
              <div class="-mr-4 flex items-center justify-between">
                <p class="opacity-60">Easy to mix up with</p>
                <button
                  type="button"
                  class="btn-icon size-11 shrink-0"
                  aria-label="Compare these words"
                  title="Compare"
                  onclick={() => {
                    if (!isSecondTap())
                      openComparison([phrase, ...(item.similar ?? [])])
                  }}
                >
                  <GitCompareArrows class="size-4 opacity-60" />
                </button>
              </div>
              <ul>
                {#each item.similar as word (word.id)}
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
            </div>
          {/if}
        </div>
      {/if}
    </div>
  </div>
</Card>
