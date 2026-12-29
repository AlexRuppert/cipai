// What a part of a character does in it: hint at the meaning, as 日 in 晴, or at the sound, as 青.

import { unique } from 'radashi'

/** Forms of the same part. */
const FORMS = [
  '人亻',
  '心忄',
  '水氵',
  '手扌',
  '言讠',
  '火灬',
  '刀刂',
  '竹⺮',
  '艹艸',
  '月⺼肉',
  '金钅',
  '糸纟糹',
  '食饣飠',
  '衣衤',
  '示礻',
  '犬犭',
  '攵攴',
  '足⻊',
  '阝⻏',
  '辶辵',
  '王𤣩',
]
const MAIN_FORM = new Map(
  FORMS.flatMap((forms) => [...forms].map((form) => [form, forms[0]!])),
)
const mainForm = (part: string) => MAIN_FORM.get(part) ?? part

export const isSameForm = (a: string, b: string) => mainForm(a) === mainForm(b)

const INITIAL = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])/

/** The end of a syllable that decides whether it rhymes: "an" of lian and "ou" of liu. */
function rhymeOf(syllable: string): string {
  const [initial = ''] = INITIAL.exec(syllable) ?? []
  let final = syllable.slice(initial.length)
  if (/^(zh|ch|sh|r|z|c|s)$/.test(initial) && final === 'i') return '-i'
  if (final.startsWith('y'))
    final = final.replace(/^yi?/, 'i').replace(/^iu/, 'v')
  if (final.startsWith('w')) final = final.replace(/^wu?/, 'u')
  if (/^[jqx]$/.test(initial)) final = final.replace(/^u/, 'v')
  // these are written shorter than they sound
  if (final === 'iu') return 'ou'
  if (final === 'ui') return 'ei'
  if (final === 'un') return 'en'
  // the e of xie is another one than that of ge
  if (/^[iv]e$/.test(final)) return 'ie'
  if (final === 'ue') return 'ie'
  return final.replace(/^[iuv](?=[aeo])/, '')
}

const withoutTone = (pinyin: string) =>
  pinyin.toLowerCase().replaceAll('ü', 'v').replace(/\d$/, '')

export type SoundLikeness = 'same' | 'rhymes'

/** How much two syllables sound alike, whatever their tones. Null if one is no hint at the other. */
export function soundLikeness(a: string, b: string): SoundLikeness | null {
  const [first, second] = [withoutTone(a), withoutTone(b)]
  if (first === second) return 'same'
  return rhymeOf(first) === rhymeOf(second) ? 'rhymes' : null
}

export interface Roles {
  meaning: string[]
  /** Each with all its readings. */
  sound: { char: string; pinyin: string[] }[]
}
export type RolesOf = (char: string) => Roles

/** The part that tells how a character is read, if it really does so. */
export function soundPart(char: string, pinyin: string, rolesOf: RolesOf) {
  const all = rolesOf(char).sound.flatMap((part) =>
    part.pinyin.flatMap((reading) => {
      const likeness = soundLikeness(reading, pinyin)
      return likeness ? [{ char: part.char, pinyin: reading, likeness }] : []
    }),
  )
  return all.find(({ likeness }) => likeness === 'same') ?? all[0] ?? null
}

export interface MetCharacter {
  char: string
  pinyin: string
}
export interface Relatives {
  role: 'sound' | 'meaning'
  /** What they share. */
  part: string
  characters: MetCharacter[]
}

const MAX_RELATIVES = 3

/**
 * Characters that the user has met, the best known first, with the same part in the same role.
 * Those that sound alike come first, as this helps the most.
 */
export function findRelatives(
  { char, pinyin }: MetCharacter,
  met: MetCharacter[],
  rolesOf: RolesOf,
): Relatives | null {
  const others = met.filter((other) => other.char !== char)
  const choose = (
    role: Relatives['role'],
    part: string,
    fits: (other: MetCharacter) => boolean,
  ): Relatives | null => {
    // the best known reading comes first, and stays
    const characters = unique(others.filter(fits), (other) => other.char)
    return characters.length
      ? { role, part, characters: characters.slice(0, MAX_RELATIVES) }
      : null
  }
  const sound = soundPart(char, pinyin, rolesOf)
  const alike =
    sound &&
    choose('sound', sound.char, (other) => {
      const shared =
        other.char === sound.char ||
        soundPart(other.char, other.pinyin, rolesOf)?.char === sound.char
      return shared && soundLikeness(other.pinyin, pinyin) !== null
    })
  if (alike) return alike
  for (const part of rolesOf(char).meaning) {
    const found = choose('meaning', part, (other) =>
      rolesOf(other.char).meaning.some((shared) => isSameForm(shared, part)),
    )
    if (found) return found
  }
  return null
}

/** Whether a part is among others in any form. 囗 and 口 are not the same, but look so. */
export const hasPart = (parts: string[], part: string) =>
  parts.some(
    (other) =>
      isSameForm(other, part) ||
      ('口囗'.includes(other) && '口囗'.includes(part)),
  )
