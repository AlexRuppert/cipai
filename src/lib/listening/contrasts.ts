// Pairs of sounds that learners confuse, and which syllable has the other sound.

interface Contrast {
  id: string
  /** Initials change at the start of a syllable, finals at its end. */
  kind: 'initial' | 'final'
  sounds: [string, string]
  /** How to tell them apart, after a mistake. */
  hint: string
  /** The rest of the syllable with the second sound, if that is written in another way. */
  rests?: Record<string, string>
}

/** zh, ch and sh are followed by "a" where j, q and x have "ia", and so on. */
const PALATAL: Record<string, string> = {
  i: 'i',
  a: 'ia',
  an: 'ian',
  ang: 'iang',
  ao: 'iao',
  ou: 'iu',
  en: 'in',
  eng: 'ing',
  ong: 'iong',
  u: 'u',
  uan: 'uan',
  un: 'un',
}
const curled = (first: string, second: string) =>
  `For ${first}, the tip of the tongue curls up and back. For ${second}, it stays down behind the lower teeth, and the lips are spread.`
const flat = (first: string, second: string) =>
  `For ${first}, the tip of the tongue curls up and back, which sounds darker. For ${second}, it is flat behind the teeth.`
const puff = (first: string, second: string) =>
  `${second} has a strong puff of air, ${first} has hardly any.`
const nasal = (first: string, second: string) =>
  `${first} ends with the tongue at the front, behind the teeth. ${second} ends at the back, as in "song", and sounds longer and darker.`

const initials = (
  first: string,
  second: string,
  hint: string,
  rests?: Record<string, string>,
): Contrast => ({
  id: `${first}-${second}`,
  kind: 'initial',
  sounds: [first, second],
  hint,
  rests,
})
const finals = (first: string, second: string, hint: string): Contrast => ({
  id: `${first}-${second}`,
  kind: 'final',
  sounds: [first, second],
  hint,
})

export const CONTRASTS: readonly Contrast[] = [
  initials('zh', 'j', curled('zh', 'j'), PALATAL),
  initials('ch', 'q', curled('ch', 'q'), PALATAL),
  initials('sh', 'x', curled('sh', 'x'), PALATAL),
  finals('an', 'ang', nasal('an', 'ang')),
  finals('en', 'eng', nasal('en', 'eng')),
  finals('in', 'ing', nasal('in', 'ing')),
  initials('zh', 'z', flat('zh', 'z')),
  initials('ch', 'c', flat('ch', 'c')),
  initials('sh', 's', flat('sh', 's')),
  initials('zh', 'ch', puff('zh', 'ch')),
  initials('j', 'q', puff('j', 'q')),
  initials('z', 'c', puff('z', 'c')),
  initials(
    'r',
    'l',
    'For r, the tongue curls back and touches nothing. For l, its tip touches the gum behind the upper teeth.',
  ),
  finals(
    'u',
    'ü',
    'Both have round lips. For u, the tongue is at the back. For ü, say "ee" with round lips.',
  ),
]
export const CONTRAST_IDS = CONTRASTS.map(({ id }) => id)
const byId = new Map(CONTRASTS.map((contrast) => [contrast.id, contrast]))

export const findContrast = (id: string) => byId.get(id)
export const nameOfContrast = (id: string) => id.replace('-', ' – ')

/** The dictionary writes "v" for "ü". */
const written = (sound: string) => sound.replace('ü', 'v')

/** The syllable, without its tone, with the second sound instead of the first; null if it has not the first. */
function otherSyllable(
  syllable: string,
  { kind, sounds, rests }: Contrast,
): string | null {
  const [first, second] = sounds.map(written) as [string, string]
  if (kind === 'final') {
    if (!syllable.endsWith(first)) return null
    const start = syllable.slice(0, -first.length)
    // only l and n have both; "ju" is written without the dots, and "ou" is another sound
    if (first === 'u' && !/^[ln]$/.test(start)) return null
    return start + second
  }
  if (!syllable.startsWith(first)) return null
  const rest = syllable.slice(first.length)
  // "zh" is not "z"
  if (rest.startsWith('h')) return null
  // "ri" and "li" have different vowels
  if (first === 'r' && rest === 'i') return null
  const other = rests ? rests[rest] : rest
  return other === undefined ? null : second + other
}

/**
 * Finds all words, as pinyin with tone numbers, that differ from one only by the second sound. It
 * remembers each syllable, as there are few of them in many words.
 */
export function counterpartFinder(contrast: Contrast) {
  const known = new Map<string, string | null>()
  const otherOf = (syllable: string) => {
    let other = known.get(syllable)
    if (other === undefined) {
      const plain = otherSyllable(syllable.slice(0, -1), contrast)
      other = plain && plain + syllable.slice(-1)
      known.set(syllable, other)
    }
    return other
  }
  return (syllables: string[]): string[] => {
    const found: string[] = []
    for (const [index, syllable] of syllables.entries()) {
      const other = otherOf(syllable)
      if (other) found.push(syllables.with(index, other).join(''))
    }
    return found
  }
}
