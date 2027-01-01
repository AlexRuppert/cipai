import { expect, it } from 'bun:test'
import { toWav } from './wav'

it('writes the same files as those of the recorded voices', async () => {
  const recorded = Bun.file('src/assets/voices/zf_001-word.wav')
  const wav = await recorded.arrayBuffer()

  expect(toWav(new Int16Array(wav.slice(44)))).toEqual(new Uint8Array(wav))
})
