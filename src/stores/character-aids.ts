import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { askCharacterAid } from '@/lib/llm/memoryAid'
import { characterAidRequest } from '@/lib/llm/parseMemoryAid'
import { askWordFamily } from '@/lib/llm/wordFamily'
import { offerUndo } from '@/lib/offer-undo'
import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
import { createAnswers } from './ai-answers'

type Character = CharacterDto.Output.Get

/** What AI says about a character in one reading, saved for everyone. */
function createSharedAnswer<T>({
  name,
  saved,
  ask,
  save,
}: {
  /** Such as "Memory aid". */
  name: string
  saved: (character: Character) => T | null
  /** `current` is the answer to be replaced. */
  ask: (character: Character, current: T | null) => Promise<T>
  save: (character: Character, answer: T | null) => Promise<boolean>
}) {
  /** By key of the character, which includes the reading. */
  const answers = createAnswers<T>()

  /** Use this wherever the answer is shown, so that a new one appears at once. */
  function answerFor(character: Character): T | null {
    const answer = answers.stateOf(character.key)?.answer
    return answer === undefined ? saved(character) : answer
  }

  async function change(character: Character, answer: T | null) {
    const isSaved = await save(character, answer)
    if (isSaved) answers.remember(character.key, { answer })
    return isSaved
  }

  return {
    answerFor,
    stateOf: ({ key }: Character) => answers.stateOf(key),

    /** Costs the user tokens, so call it only for a tap. */
    async ask(character: Character) {
      const answer = await answers.ask(character.key, () =>
        ask(character, answerFor(character)),
      )
      // shown even if saving fails, because it is paid for
      if (answer !== undefined) await save(character, answer)
    },

    async remove(character: Character) {
      const before = answerFor(character)
      if (before === null || !(await change(character, null))) return
      offerUndo(`${name} deleted`, () => change(character, before))
    },
  }
}

export type SharedAnswer = Pick<
  ReturnType<typeof createSharedAnswer>,
  'stateOf' | 'ask' | 'remove'
>

export const characterAids = createSharedAnswer({
  name: 'Memory aid',
  saved: ({ memoryAid }) => memoryAid,
  ask: (character, current) =>
    askCharacterAid(characterAidRequest(character, current)),
  save: LocalDictionaryApi.saveMemoryAid,
})

export const wordFamilies = createSharedAnswer({
  name: 'Word family',
  saved: ({ wordFamily }) => wordFamily,
  ask: askWordFamily,
  save: LocalDictionaryApi.saveWordFamily,
})
