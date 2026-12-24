<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import ReadButton from '@/components/ReadButton.svelte'
  import ToneOverview from '@/components/ToneOverview.svelte'
  import ToneQuestion from '@/components/ToneQuestion.svelte'
  import VoiceHelp from '@/components/VoiceHelp.svelte'
  import { TonesApi } from '@/lib/api/tones'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { hasChineseVoice, readAloud, stopReading } from '@/lib/speech/tts'
  import { chooseRound, soundOf } from '@/lib/tones/training'
  import type { TonesDto } from '@/server/api/tones/tones.schema'
  import { saveToneAnswer, toneTraining } from '@/stores/tones'

  let words = $state.raw<TonesDto.Word[] | null>(null)
  let hasVoice = $state<boolean>(true)
  let isLoading = $state<boolean>(true)

  let round = $state.raw<TonesDto.Word[]>([])
  let position = $state<number>(0)
  let missed = $state<TonesDto.Word[]>([])
  const current = $derived(round[position])
  const isFinished = $derived(round.length > 0 && !current)

  $effect(() => stopReading)

  async function load() {
    isLoading = true
    ;[words, hasVoice] = await Promise.all([
      words ?? TonesApi.words(),
      hasChineseVoice(),
    ])
    isLoading = false
  }
  load()

  // Safari allows sound only during a tap, so both speak at once.
  function start() {
    round = chooseRound(words ?? [], toneTraining.value)
    position = 0
    missed = []
    speak()
  }

  function next() {
    position += 1
    speak()
  }

  function speak() {
    if (current) readAloud(current.charText)
    else stopReading()
  }

  function answer(word: TonesDto.Word, isRight: boolean) {
    saveToneAnswer({ id: word.id, sound: soundOf(word)!, isRight })
    if (!isRight) missed.push(word)
  }
</script>

{#snippet startButton(label: string)}
  <button
    type="button"
    class="btn preset-filled-primary-500 h-12 w-full rounded-full"
    onclick={start}
  >
    {label}
  </button>
{/snippet}

{#snippet notice(text: string)}
  <p class="text-center opacity-70">{text}</p>
  <button
    type="button"
    class="btn preset-tonal h-11 justify-self-center rounded-full px-6"
    onclick={load}
  >
    Try again
  </button>
{/snippet}

<div class="relative mx-auto min-h-full w-full max-w-md p-4">
  {#if isLoading}
    <LoadingBar />
  {/if}
  <header class="flex items-baseline justify-between pb-4">
    <h1 class="text-2xl font-semibold">Train tones</h1>
    {#if current}
      <span class="text-sm opacity-70">{position + 1} of {round.length}</span>
    {/if}
  </header>

  {#if current}
    {#key position}
      <ToneQuestion
        word={current}
        words={words ?? []}
        nextLabel={position + 1 < round.length ? 'Next word' : 'Finish'}
        onAnswer={(isRight) => answer(current, isRight)}
        onNext={next}
      />
    {/key}
    <details class="pt-6 text-sm">
      <summary class="flex min-h-11 cursor-pointer items-center opacity-70">
        Nothing to hear?
      </summary>
      <VoiceHelp />
    </details>
  {:else if words && !hasVoice}
    <div class="animate-rise-in grid gap-4">
      <p>This device has no Chinese voice yet, so there is nothing to hear.</p>
      <VoiceHelp />
      <button
        type="button"
        class="btn preset-tonal h-11 justify-self-center rounded-full px-6"
        disabled={isLoading}
        onclick={load}
      >
        Check again
      </button>
    </div>
  {:else if words?.length}
    <div class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-6">
      {#if isFinished}
        <section class="grid grid-cols-[minmax(0,1fr)] gap-2">
          {#if missed.length === 0}
            <p>You heard every tone right.</p>
          {:else}
            <h2 class="text-lg font-medium">Worth hearing again</h2>
            <ul
              class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10"
            >
              {#each missed as word (word.id)}
                <li class="flex items-center gap-3 py-1 pl-3 pr-1">
                  <div class="min-w-0 grow">
                    <span class="text-lg">{word.charText}</span>
                    <span class="ml-1 opacity-70">
                      {convertPinyinToToneMarks(word.pinyinText)}
                    </span>
                    <span class="block truncate text-sm opacity-60">
                      {word.definitions.join(' / ')}
                    </span>
                  </div>
                  <ReadButton
                    class="size-11 shrink-0"
                    charText={word.charText}
                  />
                </li>
              {/each}
            </ul>
          {/if}
        </section>
        {@render startButton('Another round')}
      {:else}
        <p class="opacity-80">
          Hear ten words and tap the tones you heard. The words come from your
          library first. Sounds you mix up come more often.
        </p>
        {@render startButton('Start')}
      {/if}
      <ToneOverview answers={toneTraining.value.answers} />
    </div>
  {:else if words}
    <p class="text-center opacity-70">
      There are no words to train with, because the dictionary is empty.
    </p>
  {:else if !isLoading}
    {@render notice('The words could not be loaded.')}
  {/if}
</div>
