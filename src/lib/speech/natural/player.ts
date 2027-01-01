import { SAMPLE_RATE } from './model'
import type { Sound } from './sounds'

/** Safari never answers if it does not allow sound without a tap. */
const START_MS = 1000
/** After the last sound, other apps may play again and the microphone works. */
const RELEASE_MS = 3000

let context: AudioContext | undefined
let releaseTimer: ReturnType<typeof setTimeout> | undefined
/** Ends what is playing. */
let halt: (() => void) | null = null

/** Something else plays by itself, such as a round for walking. */
let isHeld = false

/** `playback` is heard in silent mode too, but keeps the microphone off. Only Safari knows it. */
function useSpeaker(isPlaying: boolean) {
  const { audioSession } = navigator as { audioSession?: { type: string } }
  if (audioSession)
    audioSession.type = isPlaying || isHeld ? 'playback' : 'auto'
}

/** Until `releaseSpeaker`, for something that plays by itself. */
export function holdSpeaker() {
  isHeld = true
  useSpeaker(true)
}
export function releaseSpeaker() {
  isHeld = false
  useSpeaker(false)
}

/** Call it directly in a tap, or Safari stays silent. */
export function openPlayer() {
  clearTimeout(releaseTimer)
  useSpeaker(true)
  context ??= new AudioContext()
  if (context.state !== 'running') void context.resume().catch(() => {})
}

export const isPlaying = () => halt !== null || isHeld

export function stopPlaying() {
  halt?.()
  halt = null
  clearTimeout(releaseTimer)
  if (context) useSpeaker(false)
}

function toBuffer(sound: Sound): AudioBuffer {
  const buffer = context!.createBuffer(1, sound.length, SAMPLE_RATE)
  const samples = buffer.getChannelData(0)
  sound.forEach((sample, i) => (samples[i] = sample / 32767))
  return buffer
}

/** The browser allows no sound before the first tap. */
export class NeedsTap extends Error {}

async function waitUntilRunning(audio: AudioContext) {
  if (audio.state === 'running') return
  await Promise.race([
    audio.resume(),
    new Promise((_, reject) =>
      setTimeout(() => reject(new NeedsTap()), START_MS),
    ),
  ])
}

/**
 * Plays sounds one after the other, each as soon as it is there. Returns how long they are in
 * milliseconds, or null if something else stopped them. Call `openPlayer` before.
 */
export async function playSounds(
  sounds: Promise<Sound | AudioBuffer>[],
  onStart: () => void = () => {},
): Promise<number | null> {
  stopPlaying()
  openPlayer()
  const audio = context!
  let isStopped = false
  let stopped: () => void = () => {}
  const stop = new Promise<void>((resolve) => (stopped = resolve))
  const sources: AudioBufferSourceNode[] = []
  const end = () => {
    isStopped = true
    for (const source of sources) source.stop()
    stopped()
  }
  halt = end
  let seconds = 0
  let endsAt = 0
  let ended: Promise<unknown> = Promise.resolve()
  try {
    for (const [i, coming] of sounds.entries()) {
      const sound = await Promise.race([coming, stop])
      if (isStopped || !sound) return null
      if (!i) await waitUntilRunning(audio)
      if (isStopped) return null
      const source = audio.createBufferSource()
      source.buffer = sound instanceof Int16Array ? toBuffer(sound) : sound
      source.connect(audio.destination)
      ended = new Promise((resolve) => (source.onended = resolve))
      const startsAt = Math.max(audio.currentTime, endsAt)
      source.start(startsAt)
      endsAt = startsAt + source.buffer.duration
      seconds += source.buffer.duration
      sources.push(source)
      if (!i) onStart()
    }
    await Promise.race([ended, stop])
    return isStopped ? null : seconds * 1000
  } catch (error) {
    // what is still heard of the parts before
    end()
    throw error
  } finally {
    if (halt === end) {
      halt = null
      releaseTimer = setTimeout(() => useSpeaker(false), RELEASE_MS)
    }
  }
}

/** A file with a recorded voice. */
export async function loadRecording(url: string): Promise<AudioBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  context ??= new AudioContext()
  return context.decodeAudioData(await response.arrayBuffer())
}
