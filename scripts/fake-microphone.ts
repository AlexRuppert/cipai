import { SAMPLE_RATE } from '@/lib/tones/pitch'
import { speak, syllablesOf } from '@/test/voice'

/**
 * For `bun run ui --mic 1,2-3,silence,refused`: runs in the page before the app. Each request for
 * the microphone gets the next of these recordings, and the last one again after that.
 */
export function fakeMicrophone(takes: string): string {
  const recordings = takes.split(',').map((take) => {
    if (take === 'refused') return null
    const samples = speak(take === 'silence' ? [] : syllablesOf(take))
    return [...samples].map((sample) => Math.round(sample * 1000) / 1000)
  })
  return `(() => {
    if (!navigator.mediaDevices) return // an empty page before the app
    const recordings = ${JSON.stringify(recordings)}
    let next = 0
    navigator.mediaDevices.getUserMedia = async () => {
      const recording = recordings[Math.min(next++, recordings.length - 1)]
      if (!recording) throw new DOMException('Refused', 'NotAllowedError')
      const context = new AudioContext()
      const buffer = context.createBuffer(1, recording.length, ${SAMPLE_RATE})
      buffer.getChannelData(0).set(recording)
      const source = context.createBufferSource()
      source.buffer = buffer
      const microphone = context.createMediaStreamDestination()
      source.connect(microphone)
      source.start(context.currentTime + 0.2)
      return microphone.stream
    }
  })()`
}
