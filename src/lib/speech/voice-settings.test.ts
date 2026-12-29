import { expect, test } from 'bun:test'
import { readVoiceSettings, usesNatural } from './voice-settings'

const DEFAULT_PLACES = {
  words: false,
  sentences: true,
  review: false,
  reader: true,
}

test('without anything saved, the natural voice may read texts and sentences', () => {
  const settings = readVoiceSettings(null)
  expect(settings).toEqual({
    naturalIn: DEFAULT_PLACES,
    naturalVoice: 'zf_001',
    deviceVoice: '',
    hadFiles: false,
    isHintShown: false,
  })
  expect(usesNatural(settings)).toBe(true)
})

test('keeps what is valid and replaces the rest', () => {
  const { naturalIn, naturalVoice, deviceVoice, hadFiles } = readVoiceSettings({
    naturalIn: { reader: false, review: true, words: 'yes', moon: true },
    naturalVoice: 'removed',
    deviceVoice: 7,
    hadFiles: true,
  })
  expect(naturalIn).toEqual({ ...DEFAULT_PLACES, reader: false, review: true })
  expect(naturalVoice).toBe('zf_001')
  expect(deviceVoice).toBe('')
  expect(hadFiles).toBe(true)
})
