import { NATURAL_VOICES, type NaturalVoice } from './natural/voices'

/** Where something is read aloud. Training tones always uses the voice of the device. */
export const PLACES = [
  'words',
  'sentences',
  'review',
  'reader',
  'listening',
] as const
export type NaturalPlace = (typeof PLACES)[number]
export type Place = NaturalPlace | 'tones'

/** Of this device, because the natural voice is downloaded on each one. */
export interface VoiceSettings {
  /** Where the natural voice reads if it can. Everywhere else, and without its files, the device does. */
  naturalIn: Record<NaturalPlace, boolean>
  naturalVoice: NaturalVoice
  /** Of the listening training; `mixed` is another one for each question. Null until the user chose one. */
  listeningVoice: NaturalVoice | 'mixed' | null
  /** The name of a voice of the device; empty for the one that Cipai prefers. */
  deviceVoice: string
  /** The natural voice was on this device, and the user did not delete it: if it is gone, Cipai asks. */
  hadFiles: boolean
  /** The hint about the natural voice is shown only once. */
  isHintShown: boolean
}

/** Where whole sentences are read, because the difference is heard most there. */
export const DEFAULT_PLACES: VoiceSettings['naturalIn'] = {
  words: false,
  sentences: true,
  review: false,
  reader: true,
  // it says some single words badly
  listening: false,
}

/** What was saved, with the default for all that is missing or no longer known. */
export function readVoiceSettings(saved: unknown): VoiceSettings {
  const {
    naturalIn,
    naturalVoice,
    listeningVoice,
    deviceVoice,
    hadFiles,
    isHintShown,
  }: { [key in keyof VoiceSettings]?: unknown } = Object(saved)
  const places = Object(naturalIn) as Record<string, unknown>
  return {
    naturalIn: Object.fromEntries(
      PLACES.map((place) => {
        const saved = places[place]
        return [
          place,
          typeof saved === 'boolean' ? saved : DEFAULT_PLACES[place],
        ]
      }),
    ) as VoiceSettings['naturalIn'],
    naturalVoice:
      NATURAL_VOICES.find((voice) => voice === naturalVoice) ??
      NATURAL_VOICES[0]!,
    listeningVoice:
      listeningVoice === 'mixed'
        ? 'mixed'
        : (NATURAL_VOICES.find((voice) => voice === listeningVoice) ?? null),
    deviceVoice: typeof deviceVoice === 'string' ? deviceVoice : '',
    hadFiles: hadFiles === true,
    isHintShown: isHintShown === true,
  }
}

/** The natural voice for a place, if nothing else is said. */
export const naturalVoiceIn = (
  { naturalVoice, listeningVoice }: VoiceSettings,
  place: Place,
): NaturalVoice =>
  place === 'listening' && listeningVoice && listeningVoice !== 'mixed'
    ? listeningVoice
    : naturalVoice

export const usesNatural = ({ naturalIn }: VoiceSettings) =>
  PLACES.some((place) => naturalIn[place])
