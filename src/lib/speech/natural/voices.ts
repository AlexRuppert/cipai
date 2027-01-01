import { SOURCE, type FilePart } from './model'

/**
 * Of the 103 voices of the model, those that spoke tones most clearly in a check of a third of them, and the
 * first one. The user hears them in the settings; to add one, see scripts/record-voices.ts.
 */
const VOICES = {
  zf_001: {
    name: 'Woman 1',
    sha256: '0a89ec12bb93fb9c74077924daf02568baad64e1f869389f5aaee01a386035f8',
  },
  zf_072: {
    name: 'Woman 2',
    sha256: '2274b572b44723e80eee422a914c96b37ee42bf9b5ca60e7f656bede7860a1d3',
  },
  zf_084: {
    name: 'Woman 3',
    sha256: '2b2d4fdefa9a6c3d9f472d91600308be8b827a929955ec66afe81aca50c99968',
  },
  zf_003: {
    name: 'Woman 4',
    sha256: 'a70654663d013a700f8afe42d57d1ce03ff49af8bdedbbb56c7e3da6e820b788',
  },
  zm_011: {
    name: 'Man 1',
    sha256: 'ec4d7d934b9aa47e0e98e6ec802bb7b0a221be6f1b67d923d33b7082d9bbfe9f',
  },
  zm_063: {
    name: 'Man 2',
    sha256: '6fbe326e5852cd9dbac7eb7e9c9989a604e51074d251a8ff8365e050c83b2a6e',
  },
}
export type NaturalVoice = keyof typeof VOICES
/** Of the same model, for the round for walking only. It reads the signs of src/lib/speech/english. */
export const ENGLISH_VOICE = 'af_maple'
const ENGLISH_SHA256 =
  'bd5b230b916ea98c67a3a7a833a3ce43e535ce56a81503f4166ee9390b9ddeeb'
export const NATURAL_VOICES = Object.keys(VOICES) as NaturalVoice[]
export const nameOfVoice = (voice: NaturalVoice) => VOICES[voice].name

/** The sound of a voice: a row of numbers for each length of a text. */
export const styleOf = (
  voice: NaturalVoice | typeof ENGLISH_VOICE,
): FilePart => ({
  url: `${SOURCE}voices/${voice}.bin`,
  size: 522_240,
  sha256: voice === ENGLISH_VOICE ? ENGLISH_SHA256 : VOICES[voice].sha256,
})
