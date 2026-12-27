<!-- What the app understood of a spoken word. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { isRightTake, type Take } from '@/lib/tones/takes'
  import type { Tone } from '@/lib/tones/tones'
  import { nameOfSound, toSound } from '@/lib/tones/training'
  import Check from '@lucide/svelte/icons/check'
  import X from '@lucide/svelte/icons/x'
  import PitchCurve from './PitchCurve.svelte'

  interface Props {
    take: Take
    expected: Tone[]
  }
  let { take, expected }: Props = $props()

  const isRight = $derived(isRightTake(take))
  const nameOf = (tones: Tone[]) => nameOfSound(toSound(tones)).toLowerCase()
</script>

<section
  class="animate-rise-in grid gap-3 rounded-lg bg-surface-500/10 p-4"
  role="status"
>
  {#if isRight === null}
    <h2 class="font-medium">Not clear, try again</h2>
    <p class="text-sm opacity-80">
      This does not count. Say the word a little louder, close to the
      microphone.
    </p>
  {:else if take.method === 'pitch'}
    {const { heard, curves, target } = $derived(take.judgment)}
    <h2 class="font-medium">
      {#if isRight}
        Right: {nameOf(expected)}
      {:else if heard}
        It sounded like {nameOf(heard)}, not {nameOf(expected)}
      {/if}
    </h2>
    <PitchCurve
      {curves}
      {target}
      isRight={expected.map(
        (tone, index) => isRight || heard?.[index] === tone,
      )}
    />
  {:else if take.attempt}
    <h2 class="font-medium">
      {isRight ? 'Right:' : 'Not right:'} understood
      <span lang="zh">{take.attempt.transcript}</span>
    </h2>
    <ul class="flex flex-wrap gap-x-6 gap-y-1">
      {#each take.attempt.matches as { targetPinyin, matched }, index (index)}
        <li class="flex items-center gap-1.5">
          {#if matched.isMatched}
            <Check class="size-4 text-success-400" aria-label="Right" />
          {:else}
            <X class="size-4 text-error-400" aria-label="Wrong" />
          {/if}
          {convertPinyinToToneMarks(targetPinyin)}
          {#if !matched.isMatched && matched.actualMatch}
            <span class="text-sm opacity-70">
              not {convertPinyinToToneMarks(matched.actualMatch)}
            </span>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>
