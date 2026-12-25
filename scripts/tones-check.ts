// Tries the check of spoken tones on real words in the Chinese voices of Windows:
// `bun run tones:check`. Use it before and after changing pitch.ts or judge-tones.ts. The
// spoken words are kept in node_modules/.cache/tones, so only the first run is slow.
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  judgeScores,
  learnRange,
  scoreTones,
  type VoiceRange,
} from '@/lib/tones/judge-tones'
import { SAMPLE_RATE, trackPitch, type Frame } from '@/lib/tones/pitch'
import { Strictnesses } from '@/lib/tones/strictness'
import type { Tone } from '@/lib/tones/tones'
import { PAIRS, SINGLES, soundOf } from '@/lib/tones/training'

const CACHE = resolve('node_modules/.cache/tones')
const WORDS = join(CACHE, 'words.txt')
const PER_SOUND = 12
const MAX_RANK = 8000
/** Windows offers these voices only to its own languages. */
const SPEAK = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$synthesizer = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$stream = [Windows.Media.SpeechSynthesis.SpeechSynthesisStream, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*1'
} | Select-Object -First 1
$speaker = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$words = Get-Content (Join-Path $env:TONES_CACHE 'words.tmp') -Encoding utf8
$voices = @($synthesizer::AllVoices | Where-Object { $_.Language -eq 'zh-CN' })
if (-not $voices.Count) { throw 'Windows has no Chinese voice. Add one in its speech settings.' }
foreach ($voice in $voices) {
  $speaker.Voice = $voice
  $name = $voice.DisplayName.Split(' ')[1]
  $folder = (New-Item -ItemType Directory -Force (Join-Path $env:TONES_CACHE $name)).FullName
  for ($i = 0; $i -lt $words.Count; $i++) {
    $task = $asTask.MakeGenericMethod($stream).Invoke($null, @($speaker.SynthesizeTextToStreamAsync($words[$i].Split('|')[1])))
    $task.Wait()
    $sound = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($task.Result)
    $file = [IO.File]::Create((Join-Path $folder "$i.wav"))
    $sound.CopyTo($file)
    $file.Close()
  }
}
`

if (!existsSync(WORDS)) await recordVoices()
const words = readFileSync(WORDS, 'utf8')
  .split('\n')
  .map((line) => {
    const [sound, charText, pinyinText] = line.split('|') as [
      string,
      string,
      string,
    ]
    return { sound, charText, pinyinText }
  })
const failures: string[] = []
for (const voice of readdirSync(CACHE).filter((name) => !name.includes('.')))
  check(voice)
console.log(
  `\nNot right at the normal level, with the melody in semitones (-- is no voice). If it is broken here, fix\npitch.ts before the limits in judge-tones.ts:\n${failures.join('\n')}`,
)

function check(voice: string) {
  const spoken = words.map((_, i) =>
    trackPitch(readWav(join(CACHE, voice, `${i}.wav`))),
  )
  let usual: VoiceRange | null = null
  // spread over all tones, which are sorted
  for (let i = 0; i < 60; i++)
    usual = learnRange(usual, spoken[(i * 37) % spoken.length]!)
  for (const sounds of [PAIRS, SINGLES]) {
    const counts = Strictnesses.map((strictness) => ({
      strictness,
      own: { right: 0, wrong: 0, unclear: 0 },
      other: { right: 0, wrong: 0, unclear: 0 },
    }))
    words.forEach(({ sound, charText, pinyinText }, i) => {
      if (!sounds.includes(sound)) return
      const scores = scoreTones(spoken[i]!, sounds === PAIRS, usual)
      for (const expected of sounds) {
        const tones = expected.split('-').map(Number) as Tone[]
        for (const { strictness, own, other } of counts)
          (expected === sound ? own : other)[
            judgeScores(scores, tones, strictness).verdict
          ]++
        if (expected !== sound) continue
        const { verdict, heard } = judgeScores(scores, tones)
        if (verdict !== 'right')
          failures.push(
            `${voice} ${charText} ${pinyinText}: ${verdict}, heard ${heard?.join('-') ?? 'nothing'}: ${melody(spoken[i]!)}`,
          )
      }
    })
    for (const { strictness, own, other } of counts)
      console.log(
        `${strictness.padEnd(11)} ${voice} ${sounds === PAIRS ? 'pairs ' : 'single'}  right/wrong/unclear in %:  correct tones ${share(own)}  other tones ${share(other)}`,
      )
  }
}

function share(counts: Record<string, number>) {
  const values = Object.values(counts)
  const total = values.reduce((sum, count) => sum + count, 0)
  return values.map((count) => Math.round((100 * count) / total)).join('/')
}

function melody(frames: Frame[]) {
  return frames
    .filter((_, i) => i % 3 === 0)
    .map(({ pitch }) => pitch?.toFixed(0) ?? '--')
    .join(' ')
    .replace(/^(-- )+|( --)+$/g, '')
}

/** The most frequent words of each sound, spoken by every voice. */
async function recordVoices() {
  if (process.platform !== 'win32')
    throw new Error('This needs the Chinese voices of Windows.')
  const seeds: {
    charText: string
    pinyinText: string
    rank?: number
  }[] = Object.values(await Bun.file('dist/seeds/phrases.json').json())
  const chosen = new Map<string, Map<string, string>>()
  for (const word of seeds
    .filter(({ rank }) => rank && rank <= MAX_RANK)
    .toSorted((a, b) => a.rank! - b.rank!)) {
    const sound = soundOf(word)
    if (!sound) continue
    const same = chosen.get(sound) ?? new Map<string, string>()
    if (same.size < PER_SOUND) same.set(word.charText, word.pinyinText)
    chosen.set(sound, same)
  }
  const lines = [...chosen].flatMap(([sound, same]) =>
    [...same].map(([char, pinyin]) => `${sound}|${char}|${pinyin}`),
  )
  mkdirSync(CACHE, { recursive: true })
  const list = join(CACHE, 'words.tmp')
  await Bun.write(list, lines.join('\n'))
  console.log(`Recording ${lines.length} words with each voice`)
  const child = Bun.spawn(['powershell', '-NoProfile', '-Command', SPEAK], {
    env: { ...process.env, TONES_CACHE: CACHE },
    stdout: 'inherit',
    stderr: 'inherit',
  })
  if ((await child.exited) !== 0) throw new Error('The recording failed.')
  // last, so that an interrupted recording starts again
  await Bun.write(WORDS, lines.join('\n'))
}

function readWav(path: string): Float32Array {
  const file = readFileSync(path)
  let rate = 0
  for (let at = 12; at + 8 <= file.length;) {
    const name = file.toString('latin1', at, at + 4)
    const size = file.readUInt32LE(at + 4)
    if (name === 'fmt ') rate = file.readUInt32LE(at + 12)
    if (name === 'data') {
      const count = Math.min(size, file.length - at - 8) >> 1
      const sampleAt = (i: number) =>
        i < count ? file.readInt16LE(at + 8 + i * 2) / 32768 : 0
      return Float32Array.from(
        { length: Math.floor((count * SAMPLE_RATE) / rate) },
        (_, i) => {
          const place = (i * rate) / SAMPLE_RATE
          const before = Math.floor(place)
          const a = sampleAt(before)
          return a + (sampleAt(before + 1) - a) * (place - before)
        },
      )
    }
    at += 8 + size + (size % 2)
  }
  throw new Error(`${path} has no sound.`)
}
