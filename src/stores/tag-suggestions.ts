import { mainFirst } from '@/lib/dictionary/meanings'
import { errorText } from '@/lib/error-text'
import { onOtherUser } from '@/lib/auth/user-change'
import { getKey } from '@/lib/dictionary/dictionary'
import { tagWords } from '@/lib/llm/tagWords'
import { writableRaw } from '@/lib/svelte.svelte'
import {
  includesTag,
  nextColor,
  shortMeaning,
  type KnownTag,
} from '@/lib/tags/tagging'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { llmApiKey } from './app'
import { allTags, loadTags } from './tags'

export type TaggedPhrase = Pick<
  PhraseDto.Output.Get,
  'charText' | 'pinyinText' | 'definitions' | 'explanation'
>

interface Suggestions {
  /** Those without an id are new. */
  tags?: KnownTag[]
  isLoading?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

/** Asked for since the app was opened, by key of the phrase. */
const suggestions = writableRaw<ReadonlyMap<string, Suggestions>>(new Map())
/** New tags that the user did not want. They are not suggested again until a restart. */
export const rejectedTags = writableRaw<string[]>([])
/** Changes with the user, so that nobody gets the answers of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  suggestions.value = new Map()
  rejectedTags.value = []
})

const keyOf = (phrase: TaggedPhrase) =>
  getKey(phrase.charText, phrase.pinyinText)

export const tagSuggestions = (phrase: TaggedPhrase) =>
  suggestions.value.get(keyOf(phrase))

export function rejectTags(names: string[]) {
  const news = names.filter(
    (name) =>
      !includesTag(
        rejectedTags.value.map((name) => ({ name })),
        name,
      ),
  )
  if (news.length) rejectedTags.value = [...rejectedTags.value, ...news]
}

/** Costs the user tokens, so call it only for a tap. */
export async function suggestTags(phrase: TaggedPhrase) {
  const key = keyOf(phrase)
  const asked = owner
  const remember = (state: Suggestions) => {
    if (asked === owner)
      suggestions.value = new Map(suggestions.value).set(key, state)
  }
  if (suggestions.value.get(key)?.isLoading) return
  if (!llmApiKey.value) return remember({ needsKey: true })
  remember({ isLoading: true })
  try {
    const known = (await loadTags()) ? allTags.value : null
    // without them, AI would invent tags that exist
    if (!known) throw new Error('Your tags could not be loaded.')
    const { charText, pinyinText } = phrase
    const meaning = shortMeaning(mainFirst(phrase))
    const found = await tagWords({
      words: [{ id: 0, charText, pinyinText, meaning }],
      tagNames: known.map(({ name }) => name),
      maxNew: 1,
      avoid: rejectedTags.value,
    })
    const tags = found.map(
      ({ name, emoji = null }): KnownTag =>
        known.find((tag) => tag.name === name) ?? {
          name,
          emoji,
          color: nextColor(known),
        },
    )
    remember({ tags })
  } catch (error) {
    remember({
      error: errorText(error),
    })
  }
}
