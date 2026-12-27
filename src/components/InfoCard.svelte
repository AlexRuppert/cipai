<script lang="ts" module>
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { SegmentsType } from '@/server/db/schema'
  import BookOpen from '@lucide/svelte/icons/book-open'
  import Bot from '@lucide/svelte/icons/bot'
  import Calculator from '@lucide/svelte/icons/calculator'
  import CircleEllipsis from '@lucide/svelte/icons/circle-ellipsis'
  import Hand from '@lucide/svelte/icons/hand'
  import Link from '@lucide/svelte/icons/link'
  import MessageSquareText from '@lucide/svelte/icons/message-square-text'
  import Play from '@lucide/svelte/icons/play'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import SquareFunction from '@lucide/svelte/icons/square-function'
  import User from '@lucide/svelte/icons/user'
  import type { Snippet } from 'svelte'
  import CopyButton from './CopyButton.svelte'
  import Disclosure from './Disclosure.svelte'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'

  export {
    aiBadge,
    definitionsElement,
    exampleElement,
    posElement,
    wordDisplay,
    wordFooterElement,
  }

  type PosVisual = {
    icon: typeof BookOpen
    className: string
  }

  const POS_VISUALS: Record<SegmentsType, PosVisual> = {
    noun: {
      icon: BookOpen,
      className: 'text-sky-200 bg-sky-500/15 ring-sky-400/30',
    },
    pronoun: {
      icon: User,
      className: 'text-sky-200 bg-sky-500/15 ring-sky-400/30',
    },
    verb: {
      icon: Play,
      className: 'text-emerald-200 bg-emerald-500/15 ring-emerald-400/30',
    },
    adverb: {
      icon: Sparkles,
      className: 'text-emerald-200 bg-emerald-500/15 ring-emerald-400/30',
    },
    adjective: {
      icon: SquareFunction,
      className: 'text-amber-200 bg-amber-500/15 ring-amber-400/30',
    },
    interjection: {
      icon: MessageSquareText,
      className: 'text-amber-200 bg-amber-500/15 ring-amber-400/30',
    },
    preposition: {
      icon: Link,
      className: 'text-violet-200 bg-violet-500/15 ring-violet-400/30',
    },
    conjunction: {
      icon: CircleEllipsis,
      className: 'text-violet-200 bg-violet-500/15 ring-violet-400/30',
    },
    particle: {
      icon: CircleEllipsis,
      className: 'text-violet-200 bg-violet-500/15 ring-violet-400/30',
    },
    'measure word': {
      icon: Hand,
      className: 'text-cyan-200 bg-cyan-500/15 ring-cyan-400/30',
    },
    numeral: {
      icon: Calculator,
      className: 'text-cyan-200 bg-cyan-500/15 ring-cyan-400/30',
    },
    idiom: {
      icon: MessageSquareText,
      className: 'text-rose-200 bg-rose-500/15 ring-rose-400/30',
    },
    phrase: {
      icon: MessageSquareText,
      className: 'text-rose-200 bg-rose-500/15 ring-rose-400/30',
    },
    unknown: {
      icon: CircleEllipsis,
      className: 'text-secondary-200 bg-secondary-500/15 ring-secondary-400/30',
    },
  }

  function getPosVisual(pos = 'unknown'): PosVisual {
    const key = pos.trim().toLowerCase()
    return Object.hasOwn(POS_VISUALS, key)
      ? POS_VISUALS[key as SegmentsType]
      : POS_VISUALS.unknown
  }
  function hideUnknownValues(elemnt: number | string | undefined): boolean {
    return elemnt === undefined || +elemnt < 1 || +elemnt >= 999999
  }
</script>

{#snippet definitionsElement(
  definitions: string[] = [],
  className: string = '',
)}
  <p class={['px-2 py-4 flex flex-wrap gap-1 grow leading-4', className]}>
    {#each definitions as definition, index}
      <span class="max-w-[calc(100%-2em)]">
        {definition}
      </span>{#if index < definitions.length - 1}<span
          class={[
            'text-orange-300 font-thin mx-1 pt-px',
            index == definitions.length - 1 && 'hidden',
          ]}
        >
          /
        </span>{/if}
    {/each}
  </p>
{/snippet}

{#snippet posElement(pos: string | undefined = undefined)}
  {const posVisual = $derived(getPosVisual(pos))}
  {const PosIcon = $derived(posVisual.icon)}
  <span
    class={[
      'inline-flex items-center place-content-center gap-1 rounded-full px-2 py-0.5 ring-1 text-xs font-medium capitalize tracking-wide',
      !pos && 'hidden!',
      posVisual.className,
    ]}
  >
    <PosIcon class="size-[.9em]" />
    {pos}
  </span>
{/snippet}

{#snippet aiBadge()}
  <span
    class="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-violet-500/15 align-text-bottom text-violet-200 ring-1 ring-violet-400/30"
    role="img"
    aria-label="Written by AI"
    title="Written by AI, so it may be wrong"
  >
    <Bot class="size-3.5" />
  </span>
{/snippet}

{#snippet wordFooterElement(
  word: Partial<
    Pick<PhraseDto.Output.Get, 'hsk' | 'rank' | 'measureWord' | 'source'>
  >,
  action: Snippet | undefined = undefined,
)}
  {const isAi = $derived(word.source === 'LLM')}
  {const hasHsk = $derived(!hideUnknownValues(word.hsk))}
  {const hasRank = $derived(!hideUnknownValues(word.rank))}
  {#if isAi || hasHsk || hasRank || word.measureWord || action}
    <div
      class="flex min-h-7 items-center gap-2 bg-secondary-50-950/50 justify-between text-sm px-2"
    >
      {#if isAi}{@render aiBadge()}{/if}
      <div
        class={[
          'flex shrink-0 gap-1 place-items-baseline',
          !hasHsk && 'hidden',
        ]}
      >
        <span class="w-[1ch]">{word.hsk}</span>
        <span class="text-xs opacity-50 mr-1 tracking-tighter">HSK</span>
      </div>
      <div
        class={['flex min-w-0 grow gap-2 place-items-center justify-center']}
      >
        <span class={[!word.measureWord && 'hidden']}>
          <TextDisplay
            class="text-xs!"
            charText={word.measureWord ?? ''}
            pinyinText={''}
          ></TextDisplay>
        </span>
      </div>
      {#if hasRank}
        <div class="shrink-0">
          <span class="opacity-50 mr-0.5">#</span>{word.rank}
        </div>
      {/if}
      {@render action?.()}
    </div>
  {/if}
{/snippet}

{#snippet exampleElement(
  example: {
    charText: string
    pinyinText: string
    translation: string
  },
  /** Instead of the plain translation. */
  translationElement: Snippet | undefined = undefined,
)}
  <Disclosure class="text-xl leading-snug">
    {#snippet summary()}<span lang="zh">{example.charText}</span>{/snippet}
    <div class="flex flex-col gap-1 pb-2 pl-2">
      <div class="flex gap-2 justify-between">
        <TextDisplay
          charText={example.charText}
          pinyinText={example.pinyinText}
          characterViewOptions={{
            showColor: true,
            showPinyin: true,
          }}
        />
        <div
          class="flex flex-col gap-2 place-self-center text-secondary-300-700"
        >
          <CopyButton
            charText={example.charText}
            pinyinText={example.pinyinText}
          ></CopyButton>
          <ReadButton
            charText={example.charText}
            pinyinText={example.pinyinText}
          ></ReadButton>
        </div>
      </div>
      {#if translationElement}
        {@render translationElement()}
      {:else}
        <p class="text-primary-50 text-lg">{example.translation}</p>
      {/if}
    </div>
  </Disclosure>
{/snippet}

{#snippet wordDisplay(
  charText: string,
  pinyinText: string,
  textDisplayClass: string = '',

  buttonsSnippet: Snippet | undefined = undefined,
  characterBadge: Snippet<[index: number]> | undefined = undefined,
)}
  <div class="flex gap-2 w-full">
    <TextDisplay
      class={`p-2 cursor-pointer min-w-0 grow basis-0 content-center ${textDisplayClass}`}
      {charText}
      {pinyinText}
      characterViewOptions={{
        showColor: true,
        showPinyin: true,
      }}
      {characterBadge}
    />

    {@render buttonsSnippet?.()}
  </div>
{/snippet}
