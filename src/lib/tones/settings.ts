import type { VoiceRange } from './judge-tones'

export type Skill = 'hear' | 'speak'
export type Method = 'pitch' | 'recognition'

/** What the device remembers for the tone training besides the answers. */
export interface ToneSettings {
  skill: Skill
  /** How spoken tones are checked, if there is a choice. */
  method: Method
  range: VoiceRange | null
}

export const DEFAULT_SETTINGS: ToneSettings = {
  skill: 'hear',
  method: 'pitch',
  range: null,
}

const isRange = (saved: unknown): saved is VoiceRange => {
  const { low, high, takes } = (saved ?? {}) as Partial<VoiceRange>
  return [low, high, takes].every(Number.isFinite) && low! <= high!
}

/** Whatever was stored, the result is usable. */
export function parseSettings(stored: string | null): ToneSettings {
  try {
    const saved: Partial<Record<keyof ToneSettings, unknown>> | null =
      JSON.parse(stored ?? 'null')
    return {
      skill: saved?.skill === 'speak' ? 'speak' : 'hear',
      method: saved?.method === 'recognition' ? 'recognition' : 'pitch',
      range: isRange(saved?.range) ? saved.range : null,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}
