<!-- One screen of a session: the card, and below it the ratings or the buttons of a step that is not rated. -->
<script lang="ts">
  import { dialHeight } from '@/lib/dial'
  import { takeFocus } from '@/lib/focus'
  import type { SessionStep } from '@/lib/flashcard/session'
  import { keyHint } from '@/lib/shortcuts'
  import { keepToastsAbove } from '@/lib/toast-room'
  import { userSettings } from '@/stores/user-settings'
  import type { ComponentProps, Snippet } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import ReviewCard from './ReviewCard.svelte'
  import ReviewCardMenu from './ReviewCardMenu.svelte'
  import ReviewControl from './ReviewControl.svelte'
  import StepButtons from './StepButtons.svelte'

  interface Props {
    step: SessionStep
    /** For screen readers, such as "Card 2 of 18". */
    label: string
    isPractice?: boolean
    isRevealed: boolean
    /** While the word is being changed on the server. */
    isBusy: boolean
    /** For steps that are not rated. */
    buttons: Omit<ComponentProps<typeof StepButtons>, 'isDisabled'> | null
    onReveal: () => void
    onSkip: () => void
    onExclude: () => void
    onSubmitRating: ComponentProps<typeof ReviewControl>['onSubmitRating']
    /** In the space above the buttons that the answer does not need yet. */
    about: Snippet
  }
  let {
    step,
    label,
    isPractice = false,
    isRevealed,
    isBusy,
    buttons,
    onReveal,
    onSkip,
    onExclude,
    onSubmitRating,
    about,
  }: Props = $props()

  /** Tailwind's `md`, where panels take the place of the dial. */
  const isWide = new MediaQuery('width >= 48rem')
  /** Between the card and the highest point of the dial, in pixels. */
  const CARD_GAP = 4

  const isDial = $derived(!buttons && !isWide.current)
  const isLook = $derived(step.kind === 'look')
</script>

{#snippet cardMenu()}
  <ReviewCardMenu
    item={step.item}
    onExclude={isPractice ? undefined : onExclude}
    onSkip={step.isRepeat && !buttons ? onSkip : undefined}
  />
{/snippet}

<!-- on a wide screen the buttons stay near the card, otherwise near the thumb -->
<div
  class="flex min-h-0 grow flex-col md:mx-auto md:max-h-160 md:w-full md:max-w-lg"
>
  <div
    class="flex min-h-0 grow flex-col overflow-y-auto px-2 pt-1 outline-none"
    role="group"
    aria-label={label}
    tabindex="-1"
    {@attach takeFocus}
  >
    <ReviewCard
      item={step.item}
      label={!isLook ? undefined : isPractice ? 'Look again' : 'New word'}
      {isRevealed}
      isFirstLook={isLook && !isPractice}
      {onReveal}
      menu={cardMenu}
    />
  </div>
  <!-- as high as the ratings also before they appear, so that nothing moves -->
  <div
    class={[
      'relative flex w-full shrink-0 flex-col items-center justify-end gap-3 px-2 pt-1 pb-[calc(--spacing(5)+env(safe-area-inset-bottom))]',
      isWide.current &&
        'min-h-[calc(--spacing(62)+env(safe-area-inset-bottom))]',
    ]}
    style:min-height={isDial
      ? `calc(${dialHeight(step.item.directions.length) + CARD_GAP}px + env(safe-area-inset-bottom))`
      : undefined}
    {@attach keepToastsAbove}
  >
    {#if isPractice}
      <p class="px-2 text-center text-sm opacity-70">
        Practice only: your schedule stays the same
      </p>
    {/if}
    {#if !isRevealed}
      {@render about()}
    {/if}
    {#if buttons}
      <StepButtons {...buttons} isDisabled={isBusy} />
    {:else}
      {#if step.isRepeat && !isRevealed}
        <button
          type="button"
          class={[
            'btn absolute top-0 h-11 text-sm text-primary-400',
            userSettings.value.leftHanded ? 'right-0' : 'left-0',
          ]}
          disabled={isBusy}
          {...keyHint('S')}
          onclick={onSkip}
        >
          Skip for now
        </button>
      {/if}
      <ReviewControl
        directions={step.item.directions}
        {isRevealed}
        isWide={isWide.current}
        isDisabled={isBusy || step.waitsFor !== undefined}
        {onReveal}
        {onSubmitRating}
      />
    {/if}
  </div>
</div>
