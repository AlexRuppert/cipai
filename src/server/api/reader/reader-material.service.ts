import { shuffle } from '@/lib/training/certainty'
import { mapProp } from '../collection'
import {
  describeWords,
  knownMaterial,
  statusOfOwn,
} from '../flashcards/ai-material'
import { ownWords, type LibraryWord } from '../flashcards/own-words'
import { fromSource } from '../flashcards/word-sources'
import { SuggestionsService } from '../suggestions/suggestions.service'
import type { ReaderDto } from './reader.schema'
import { ReaderTextsService } from './reader-texts.service'

const HINTS = 10
/** Longer entries are sentences that somebody added. */
const MAX_WORD_LENGTH = 4
/** Chosen from this many times as many, so that the next text has other words. */
const VARIETY = 3

const sample = <T>(items: T[], count: number) => shuffle(items).slice(0, count)

/** Chooses the words of the user from which AI writes a text. */
export abstract class ReaderMaterialService {
  static async choose(
    {
      learning,
      source,
      tagIds,
      withNewWords,
      isDaily,
    }: ReaderDto.MaterialInput,
    userId: string,
  ): Promise<ReaderDto.Material> {
    const words = ownWords(userId).filter(
      ({ charText }) => charText.length <= MAX_WORD_LENGTH,
    )
    const hints = withNewWords
      ? (await SuggestionsService.list(userId)).words
      : []
    return {
      hasRoom: isDaily || ReaderTextsService.hasRoom(userId),
      ...knownMaterial(words),
      learning: describeWords(
        ReaderMaterialService.chooseLearning(
          words,
          { learning, source, tagIds, isDaily },
          userId,
        ),
      ),
      hints: mapProp(sample(hints, HINTS), 'charText'),
    }
  }

  private static chooseLearning(
    words: LibraryWord[],
    {
      learning: wanted,
      source,
      tagIds,
      isDaily,
    }: Omit<ReaderDto.MaterialInput, 'withNewWords'>,
    userId: string,
  ): LibraryWord[] {
    if (!wanted) return []
    const isActive = fromSource({ source: 'shaky', tagIds }, userId)
    const active = words.filter(
      (word) => statusOfOwn(word) === 'learning' && isActive(word.id),
    )
    // `ownWords` has the best known first and those never reviewed last
    const shaky = [
      ...active.filter(({ isReviewed }) => isReviewed).toReversed(),
      ...active.filter(({ isReviewed }) => !isReviewed),
    ]
    const isWanted = fromSource({ source, tagIds }, userId)
    const fitting = shaky.filter(({ id }) => isWanted(id))
    // the text of the day takes one tap, so nobody can choose something else for it
    const chosen = isDaily && !fitting.length ? shaky : fitting
    return sample(chosen.slice(0, wanted * VARIETY), wanted)
  }
}
