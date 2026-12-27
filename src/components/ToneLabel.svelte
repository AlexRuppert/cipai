<!-- What is on the button of a tone, with a mark after the answer. -->
<script lang="ts">
  import type { ToneState } from '@/lib/tones/answers'
  import type { Tone } from '@/lib/tones/tones'
  import Check from '@lucide/svelte/icons/check'
  import X from '@lucide/svelte/icons/x'
  import ToneContour from './ToneContour.svelte'

  interface Props {
    tone: Tone
    state: ToneState
    isSmall?: boolean
  }
  let { tone, state, isSmall = false }: Props = $props()
</script>

<ToneContour
  tones={[tone]}
  class={isSmall ? 'h-6' : 'h-7'}
  isPlain={state !== 'open' && state !== 'other'}
/>
<span class={['flex items-center text-xs', isSmall ? 'h-3.5' : 'h-4']}>
  <!-- a narrow part has no room for the word and the mark -->
  {#if !(isSmall && tone === 5 && (state === 'right' || state === 'wrong'))}
    {tone === 5 ? 'neutral' : tone}
  {/if}
  {#if state === 'right'}
    <Check class="size-3.5" aria-label="right" />
  {:else if state === 'wrong'}
    <X class="size-3.5" aria-label="your answer" />
  {/if}
</span>
