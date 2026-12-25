export type MicrophoneError = 'refused' | 'missing' | 'unsupported' | 'failed'

export const MICROPHONE_ERRORS: Record<MicrophoneError, string> = {
  refused: 'Allow Cipai to use the microphone in the settings, then try again.',
  missing: 'This device has no microphone.',
  unsupported: 'This browser cannot record sound.',
  failed: 'The recording failed. Try again.',
}
