<!--
  Tries the natural voice on a real device and measures it, only with the development server, at
  /voices.html. Every step is in node_modules/.cache/voices/log.txt.
-->
<script lang="ts">
  import { ReaderApi } from '@/lib/api/reader'
  import { piecesOf } from '@/lib/reader/sentence-parts'
  import { SLOW_RATE } from '@/lib/reader/playback'
  import { closeEngine, makeSound } from '@/lib/speech/natural/engine'
  import { SAMPLE_RATE } from '@/lib/speech/natural/model'
  import { openPlayer, playSounds } from '@/lib/speech/natural/player'
  import { describe, report, reportErrors } from '@/lib/speech/natural/report'
  import { toSpokenSigns } from '@/lib/speech/natural/signs'
  import { deviceVoices, readAloud, stopReading } from '@/lib/speech/tts'
  import { downloadNaturalVoice, naturalVoice } from '@/stores/natural-voice'
  import { voiceSettings } from '@/stores/voice-settings'
  import { readWords } from '@/lib/grammar/grammar'

  /** From short to long, so that a crash shows how much was too much. */
  const SAMPLES = [
    '你好|ni3hao3',
    '我|wo3 想|xiang3 买|mai3 一|yi1 张|zhang1 火车票|huo3che1piao4 。',
    '虽然|sui1ran2 今天|jin1tian1 下雨|xia4yu3 ， 但是|dan4shi4 我们|wo3men5 还是|hai2shi5 决定|jue2ding4 出去|chu1qu4 走走|zou3zou5 。',
  ].map((marked) => readWords(marked))
  const REPEATS = 4
  /** What was being created; it is still there if the page ended meanwhile. */
  const BUSY_KEY = 'voices-busy'

  let text = $state<string>('')
  let isSlow = $state<boolean>(false)
  let isTesting = $state<boolean>(false)
  let lines = $state<string[]>([])
  const { files, doneMB, totalMB } = $derived(naturalVoice.value)

  reportErrors('page')
  const about = {
    browser: navigator.userAgent,
    isolated: crossOriginIsolated,
    cores: navigator.hardwareConcurrency,
    voices: deviceVoices().map(({ name }) => name),
    endedDuring: localStorage.getItem(BUSY_KEY),
  }
  localStorage.removeItem(BUSY_KEY)
  report('page: opened', about)

  function show(line: string) {
    lines = [line, ...lines]
    report('page', line)
  }

  async function create(signs: string) {
    const began = performance.now()
    localStorage.setItem(BUSY_KEY, signs)
    try {
      const sound = await makeSound({
        signs,
        voice: voiceSettings.value.naturalVoice,
        speed: isSlow ? SLOW_RATE : 1,
      })
      const seconds = (performance.now() - began) / 1000
      show(
        `${seconds.toFixed(1)} s for ${(sound.length / SAMPLE_RATE).toFixed(1)} s: ${signs}`,
      )
      return sound
    } finally {
      localStorage.removeItem(BUSY_KEY)
    }
  }

  async function wordsOf(own: string) {
    const result = await ReaderApi.read(own)
    if (!result) throw new Error('The words need the server and a login.')
    const byId = new Map(result.words.map((word) => [word.id, word]))
    return piecesOf(
      result.tokens,
      result.tokens.map(({ wordIds }) => byId.get(wordIds?.[0] ?? -1)),
    )
  }

  async function hear(words: ReturnType<typeof wordsOf> | (typeof SAMPLES)[0]) {
    openPlayer()
    try {
      const signs = toSpokenSigns(await words)
      if (!signs) throw new Error('Something in it has no reading.')
      await playSounds([create(signs)])
    } catch (error) {
      show(describe(error))
    }
  }

  /** Without sound, so that it can run beside something else. */
  async function test() {
    isTesting = true
    try {
      for (const words of SAMPLES)
        for (let i = 0; i < REPEATS; i++) await create(toSpokenSigns(words)!)
      show('Stable')
    } catch (error) {
      show(describe(error))
    }
    isTesting = false
  }
</script>

<main
  class="mx-auto grid h-dvh max-w-xl content-start gap-4 overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
>
  <p class="text-sm wrap-anywhere">{JSON.stringify(about)}</p>
  {#if files === 'ready'}
    {#each SAMPLES as words}
      {const sample = $derived(words.map((word) => word.text).join(''))}
      <div class="flex items-center gap-2">
        <span lang="zh" class="flex-1">{sample}</span>
        <button class="btn preset-tonal h-11" onclick={() => hear(words)}>
          Natural
        </button>
        <button
          class="btn preset-tonal h-11"
          onclick={() => readAloud({ text: sample, place: 'tones' })}
        >
          Device
        </button>
      </div>
    {/each}
    <form
      class="flex gap-2"
      onsubmit={(event) => {
        event.preventDefault()
        void hear(wordsOf(text))
      }}
    >
      <input
        class="input h-11 text-base"
        aria-label="Your own text"
        placeholder="Your own text"
        maxlength="500"
        bind:value={text}
      />
      <button class="btn preset-tonal h-11">Natural</button>
    </form>
    <div class="flex flex-wrap items-center gap-2">
      <label class="flex h-11 items-center gap-2">
        <input type="checkbox" class="checkbox" bind:checked={isSlow} /> Slow
      </label>
      <button class="btn preset-tonal h-11" onclick={stopReading}>Stop</button>
      <button class="btn preset-tonal h-11" onclick={() => closeEngine()}>
        Close the model
      </button>
      <button class="btn preset-tonal h-11" disabled={isTesting} onclick={test}>
        Is it stable?
      </button>
    </div>
  {:else}
    <button
      class="btn preset-tonal h-11"
      onclick={() => void downloadNaturalVoice()}
    >
      Download ({files}, {doneMB} of {totalMB} MB)
    </button>
  {/if}
  <ul class="grid gap-1 text-sm wrap-anywhere" role="status">
    {#each lines as line}<li>{line}</li>{/each}
  </ul>
</main>
