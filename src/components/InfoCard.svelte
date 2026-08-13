<script lang="ts" module>
  import { readAloud } from '@/lib/tts/tts'
  import {
    BookOpen,
    Calculator,
    CircleEllipsis,
    Hand,
    Link,
    MessageSquareText,
    Play,
    Sparkles,
    SquareFunction,
    User,
  } from '@lucide/svelte'
  import CopyButton, {
    type CopyMenuOption,
    type CopyMenuSelectionContext,
  } from './CopyButton.svelte'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import { type PhrasesGetResult } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { SegmentsType } from '@/server/db/schema'

  export {
    definitionsElement,
    exampleElement,
    wordDisplay,
    wordFooterElement,
    posElement,
  }

  type PosVisual = {
    icon: typeof BookOpen
    className: string
  }

  const POS_VISUALS: Record<SegmentsType | 'phrase', PosVisual> = {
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

  function normalizePos(pos: string): SegmentsType | 'phrase' | undefined {
    const normalized = pos.trim().toLowerCase()
    return normalized in POS_VISUALS
      ? (normalized as SegmentsType | 'phrase')
      : undefined
  }

  function getPosVisual(pos: string | undefined): PosVisual {
    if (!pos) {
      return {
        icon: CircleEllipsis,
        className:
          'text-secondary-200 bg-secondary-500/15 ring-secondary-400/30',
      }
    }

    const normalizedPos = normalizePos(pos)
    if (!normalizedPos) {
      return {
        icon: CircleEllipsis,
        className:
          'text-secondary-200 bg-secondary-500/15 ring-secondary-400/30',
      }
    }

    return POS_VISUALS[normalizedPos]
  }
  function hideUnknownValues(elemnt: number | string | undefined): boolean {
    return elemnt === undefined || +elemnt < 1 || +elemnt >= 999999
  }
</script>

{#snippet definitionsElement(definitions: string[], className: string = '')}
  <p class={['px-2 py-4 flex flex-wrap gap-1 leading-4', className]}>
    {#each definitions as definition, index}
      <span class="max-w-[calc(100%-2em)]">{definition}</span
      >{#if index < definitions.length - 1}<span
          class={[
            'text-orange-300 font-thin mx-1 pt-px',
            index == definitions.length - 1 && 'hidden',
          ]}>/</span
        >{/if}
    {/each}
  </p>
{/snippet}

{#snippet posElement(pos: string | undefined = undefined)}
  {@const posVisual = getPosVisual(pos)}
  {@const PosIcon = posVisual.icon}
  <span
    class={[
      'inline-flex items-center place-content-center gap-1 rounded-full px-2 py-0.5 ring-1 text-xs font-medium capitalize tracking-wide',
      ,
      !pos && 'hidden!',
      posVisual.className,
    ]}
  >
    <PosIcon class="size-[.9em]" />
    {pos}
  </span>
{/snippet}

{#snippet wordFooterElement(
  word: Partial<Pick<PhrasesGetResult, 'hsk' | 'rank' | 'measureWord'>>,
  pos: string | undefined = undefined,
)}
  {@const posVisual = getPosVisual(pos)}
  {@const PosIcon = posVisual.icon}
  <div class="flex bg-secondary-50-950/50 justify-between text-sm px-2 py-1">
    <div
      class={[
        'flex gap-1 place-items-baseline',
        hideUnknownValues(word.hsk) && 'hidden',
      ]}
    >
      <span class="w-[1ch]">{word.hsk}</span>
      <span class="text-xs opacity-50 mr-1 tracking-tighter">HSK</span>
    </div>
    <div class={['flex gap-2 place-items-center w-full justify-center']}>
      <span class={[word.measureWord === undefined && 'hidden']}>
        <TextDisplay
          class="text-xs!"
          charText={word.measureWord ?? ''}
          pinyinText={''}
        ></TextDisplay>
      </span>
    </div>
    <div class={[hideUnknownValues(word.rank) && 'opacity-0']}>
      <span class="opacity-50 mr-0.5">#</span>{word.rank}
    </div>
  </div>
{/snippet}

{#snippet exampleElement(
  example: {
    charText: string
    pinyinText: string
    translation: string
  },
  copyMenuOptions: CopyMenuOption[] = [],
  onCopyMenuSelect?: (
    context: CopyMenuSelectionContext,
  ) => void | Promise<void>,
)}
  <details class="disclosure">
    <summary
      class="rounded-none! flex text-xl! cursor-pointer disclosure-summary"
    >
      {example.charText}
    </summary>

    <div class="flex flex-col gap-1 p-2 disclosure-content">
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
            options={copyMenuOptions}
            onOptionSelect={onCopyMenuSelect}
          ></CopyButton>
          <ReadButton
            charText={example.charText}
            pinyinText={example.pinyinText}
          ></ReadButton>
        </div>
      </div>
      <p class="text-primary-50 text-lg">{example.translation}</p>
    </div>
  </details>
{/snippet}

{#snippet wordDisplay(
  charText: string,
  pinyinText: string,
  textDisplayClass: string = '',
  copyMenuOptions: CopyMenuOption[] = [],
  onCopyMenuSelect?: (
    context: CopyMenuSelectionContext,
  ) => void | Promise<void>,
)}
  <div class="flex gap-2 w-full">
    <TextDisplay
      class={`p-2 cursor-pointer grow content-center ${textDisplayClass}`}
      {charText}
      {pinyinText}
      characterViewOptions={{
        showColor: true,
        showPinyin: true,
      }}
      onclick={() => {
        readAloud(charText, pinyinText)
      }}
    />
    <div class="flex flex-col gap-1 place-self-start text-secondary-300-700">
      <CopyButton
        {charText}
        {pinyinText}
        class="btn-icon-xl p-1!"
        options={copyMenuOptions}
        onOptionSelect={onCopyMenuSelect}
      />
      <ReadButton {charText} {pinyinText} class="btn-icon-xl p-1!" />
    </div>
  </div>
{/snippet}
