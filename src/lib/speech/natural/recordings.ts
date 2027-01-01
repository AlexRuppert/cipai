import { recordingName, type SampleId } from './samples'
import type { NaturalVoice } from './voices'

const RECORDINGS = import.meta.glob<string>('@/assets/voices/*.wav', {
  query: '?url',
  import: 'default',
  eager: true,
})

/** The address of what a natural voice says in the settings, without the download. */
export const recordingUrl = (voice: NaturalVoice, id: SampleId) =>
  Object.entries(RECORDINGS).find(([path]) =>
    path.endsWith(`/${recordingName(voice, id)}`),
  )?.[1]
