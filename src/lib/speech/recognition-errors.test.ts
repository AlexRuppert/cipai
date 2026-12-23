import { describe, expect, it } from 'bun:test'

import { describeRecognitionError } from '@/lib/speech/recognition-errors'

describe('describeRecognitionError', () => {
  it('points users of the installed app to the browser', () => {
    for (const error of ['service-not-allowed', 'unsupported'] as const) {
      expect(describeRecognitionError(error, true)).toContain('Open Cipai in')
    }
  })

  it('explains refusals in a browser tab without mentioning the installed app', () => {
    expect(describeRecognitionError('service-not-allowed', false)).toContain(
      'Dictation',
    )
    expect(describeRecognitionError('not-allowed', false)).toContain(
      'microphone',
    )
  })

  it('stays silent when the user stopped or said nothing', () => {
    expect(describeRecognitionError('aborted', true)).toBeNull()
    expect(describeRecognitionError('no-speech', true)).toBeNull()
  })

  it('reports any other error', () => {
    expect(describeRecognitionError('network', false)).toContain('network')
  })
})
