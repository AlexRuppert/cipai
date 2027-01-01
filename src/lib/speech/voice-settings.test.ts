import { expect, test } from 'bun:test'
import {
  naturalVoiceIn,
  readVoiceSettings,
  usesNatural,
} from './voice-settings'

const DEFAULT_PLACES = {
  words: false,
  sentences: true,
  review: false,
  reader: true,
  listening: false,
}

test('without anything saved, the natural voice may read texts and sentences', () => {
  const settings = readVoiceSettings(null)
  expect(settings).toEqual({
    naturalIn: DEFAULT_PLACES,
    naturalVoice: 'zf_001',
    listeningVoice: null,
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

test('listening follows the voice of the settings until it has its own', () => {
  const settings = readVoiceSettings({ naturalVoice: 'zm_011' })
  expect(naturalVoiceIn(settings, 'listening')).toBe('zm_011')
  const own = readVoiceSettings({ ...settings, listeningVoice: 'zf_003' })
  expect(naturalVoiceIn(own, 'listening')).toBe('zf_003')
  expect(naturalVoiceIn(own, 'reader')).toBe('zm_011')
  const voiceOf = (listeningVoice: unknown) =>
    readVoiceSettings({ listeningVoice }).listeningVoice
  expect(voiceOf('mixed')).toBe('mixed')
  expect(voiceOf('removed')).toBeNull()
})
