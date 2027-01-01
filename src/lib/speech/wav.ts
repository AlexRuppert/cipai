// Sound files with 16 bits and one channel, as src/assets/voices has them.
import { SAMPLE_RATE } from './natural/model'

const HEADER = 44

export function toWav(sound: Int16Array): Uint8Array<ArrayBuffer> {
  const wav = new Uint8Array(HEADER + sound.length * 2)
  const view = new DataView(wav.buffer)
  const write = (at: number, text: string) =>
    wav.set(new TextEncoder().encode(text), at)
  write(0, 'RIFF')
  view.setUint32(4, wav.length - 8, true)
  write(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, sound.length * 2, true)
  sound.forEach((sample, i) => view.setInt16(HEADER + i * 2, sample, true))
  return wav
}
