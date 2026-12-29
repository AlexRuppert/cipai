import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { onOtherUser } from '@/lib/auth/user-change'
import { askMemoryAid } from '@/lib/llm/memoryAid'
import { memoryAidRequest } from '@/lib/llm/parseMemoryAid'
import { readingsIn } from '@/lib/suggestions/shared-characters'
import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { createAnswers } from './ai-answers'
import { knownCharacters, loadKnownCharacters } from './known-characters'

type Card = FlashcardDto.Output.Get

/** The last one by id of the card, so that the next is different. Saved only with the note. */
const answers = createAnswers<string>()
/** They arrived after the form was closed, so nobody has seen them. */
const unseen = new Set<number>()

onOtherUser(() => {
  unseen.clear()
  answers.forget()
})

export const memoryAidState = (id: number) => answers.stateOf(String(id))

/** The suggestion that nobody has seen yet, which then counts as seen. */
export const takeMemoryAid = (id: number) =>
  unseen.delete(id) ? memoryAidState(id)?.answer : undefined

/** Costs the user tokens, so call it only for a tap. `takeMemoryAid` has the answer. */
export async function suggestMemoryAid({ id, phrase }: Card) {
  if (unseen.has(id)) return
  const last = memoryAidState(id)?.answer ?? undefined
  const aid = await answers.ask(String(id), async () => {
    const chars = [...new Set(readingsIn(phrase).map(({ char }) => char))]
    // without either the answer only fits less well
    const [entries] = await Promise.all([
      LocalDictionaryApi.getCharacters(chars).catch(() => null),
      loadKnownCharacters().catch(() => undefined),
    ])
    return askMemoryAid(
      memoryAidRequest(phrase, knownCharacters.value, entries ?? [], last),
    )
  })
  if (aid) unseen.add(id)
}
