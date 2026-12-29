import data from '@/assets/data/character-roles.json'
import { MEANING_PARTS } from '@/lib/characters/meaning-parts'
import { isSameForm, type Roles } from '@/lib/characters/roles'

// written by scripts/character-roles.ts
const SOUNDS = data.sounds as Record<string, string[]>
const MEANINGS = data.meanings as Record<string, string>
const ROLES: ReadonlyMap<string, Roles> = new Map(
  data.roles.split(' ').map((entry) => {
    const [char = '', ...parts] = entry
    const [meaning = '', sound = ''] = parts.join('').split('|')
    return [
      char,
      {
        meaning: [...meaning],
        sound: [...sound].map((part) => ({
          char: part,
          pinyin: SOUNDS[part] ?? [],
        })),
      },
    ]
  }),
)
const NONE: Roles = { meaning: [], sound: [] }

export const rolesOf = (char: string): Roles => ROLES.get(char) ?? NONE

/** What a part says about the meaning of a character: 月 in 脸 is no moon. */
export const partMeaning = (part: string): string =>
  MEANING_PARTS.find(({ char }) => isSameForm(char, part))?.meaning ??
  MEANINGS[part] ??
  ''
