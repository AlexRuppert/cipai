// Records what the settings let users hear to compare the natural voices before they download anything:
// `bun scripts/record-voices.ts`. Recordings that exist are kept, so delete those of a changed sample. For another
// voice, add it to src/lib/speech/natural/voices.ts first; this also prints the checksums that belong there.
import { existsSync } from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
import { SAMPLE_RATE } from '@/lib/speech/natural/model'
import { recordingName, samples } from '@/lib/speech/natural/samples'
import { cutSigns, toSpokenSigns } from '@/lib/speech/natural/signs'
import { NATURAL_VOICES } from '@/lib/speech/natural/voices'
import { MODEL_PATH, voiceFile } from './voice-files'

const STYLE_SIZE = 256

const { vocab } = (await (await voiceFile('tokenizer.json')).json()).model
const model = new Uint8Array(await (await voiceFile(MODEL_PATH)).arrayBuffer())
const session = await ort.InferenceSession.create(model, {
  logSeverityLevel: 3, // only errors
})
const toIds = (words: (typeof samples)[number]['words']) =>
  [...cutSigns(toSpokenSigns(words)!).join(' ')].flatMap(
    (sign) => vocab[sign] ?? [],
  )

for (const voice of NATURAL_VOICES) {
  const bytes = await (await voiceFile(`voices/${voice}.bin`)).arrayBuffer()
  const sum = new Bun.CryptoHasher('sha256').update(bytes).digest('hex')
  console.log(`${voice}: '${sum}'`)
  for (const { id, words } of samples) {
    const path = `src/assets/voices/${recordingName(voice, id)}`
    if (existsSync(path)) continue
    const samplesOfVoice = await speak(toIds(words), new Float32Array(bytes))
    await Bun.write(path, toWav(samplesOfVoice))
    const seconds = samplesOfVoice.length / SAMPLE_RATE
    console.log(`  ${id}: ${seconds.toFixed(1)} s`)
  }
}

async function speak(ids: number[], styles: Float32Array) {
  const at = ids.length * STYLE_SIZE
  const output = await session.run({
    input_ids: new ort.Tensor(
      'int64',
      BigInt64Array.from([0, ...ids, 0], BigInt),
      [1, ids.length + 2],
    ),
    style: new ort.Tensor('float32', styles.slice(at, at + STYLE_SIZE), [
      1,
      STYLE_SIZE,
    ]),
    speed: new ort.Tensor('float32', new Float32Array([1]), [1]),
  })
  return Object.values(output)[0]!.data as Float32Array
}

/** Samples from -1 to 1, as a sound file with 16 bits. */
function toWav(samples: Float32Array): Uint8Array {
  const wav = Buffer.alloc(44 + samples.length * 2)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(SAMPLE_RATE, 24)
  wav.writeUInt32LE(SAMPLE_RATE * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(samples.length * 2, 40)
  samples.forEach((sample, i) => {
    const value = Math.max(-1, Math.min(1, sample))
    wav.writeInt16LE(Math.round(value * 32767), 44 + i * 2)
  })
  return wav
}
