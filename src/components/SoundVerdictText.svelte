<!-- Which of two similar words the browser understood. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { SoundVerdict, ToneSlip } from '@/lib/listening/judge-sound'
  import type { ListeningDto } from '@/server/api/listening/listening.schema'

  interface Props {
    /** Null if nothing was understood. */
    transcript: string | null
    verdict: SoundVerdict
    /** Empty if the tones were right or are not checked. */
    slips: ToneSlip[]
    pair: ListeningDto.Pair
    asked: 0 | 1
  }
  let { transcript, verdict, slips, pair, asked }: Props = $props()
  const other = $derived(pair.words[asked ? 0 : 1].charText)
</script>

{#if !transcript}
  <p>Nothing was understood. Say it a little louder.</p>
{:else if verdict === 'right' && slips.length}
  <p class="text-warning-300">
    Right sounds, but not the tones: understood
    <span lang="zh">{transcript}</span>,
    {slips
      .map(
        ({ expected, heard }) =>
          `${convertPinyinToToneMarks(heard)} instead of ${convertPinyinToToneMarks(expected)}`,
      )
      .join(', ')}
  </p>
{:else if verdict === 'right'}
  <p class="text-success-300">
    Right, understood <span lang="zh">{transcript}</span>
  </p>
{:else if verdict === 'other'}
  <p class="text-error-300">It sounded like <span lang="zh">{other}</span></p>
{:else}
  <p class="text-error-300">
    Understood <span lang="zh">{transcript}</span>, which is neither of the two
  </p>
{/if}
