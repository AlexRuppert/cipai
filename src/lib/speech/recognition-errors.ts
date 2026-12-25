export type RecognitionError = SpeechRecognitionErrorCode | 'unsupported'

/** Whether trying again is no use for now, so that something else has to do. */
export const isUnavailable = (error: RecognitionError): boolean =>
  [
    'unsupported',
    'service-not-allowed',
    'language-not-supported',
    'network',
  ].includes(error)

/**
 * Text to show for a failed pronunciation attempt, or null when the user stopped
 * it or said nothing. `isInstalled` is whether the app runs from the home screen,
 * where iOS can refuse speech recognition that works in Safari itself.
 */
export function describeRecognitionError(
  error: RecognitionError,
  isInstalled: boolean,
): string | null {
  switch (error) {
    case 'aborted':
    case 'no-speech':
      return null
    case 'not-allowed':
      return 'Allow microphone access and speech recognition for Cipai in the settings.'
    case 'service-not-allowed':
    case 'unsupported':
      if (isInstalled) {
        return 'Speech recognition is not available in the installed app. Open Cipai in the browser instead.'
      }
      return error === 'unsupported'
        ? 'This browser does not support speech recognition.'
        : 'Speech recognition was refused. Check that Siri or Dictation is turned on.'
    default:
      return `Speech recognition failed (${error}).`
  }
}
