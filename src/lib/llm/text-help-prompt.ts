import catalogue from '@/assets/data/grammar/catalogue.json'
import { isWorthSaying } from '@/lib/grammar/grammar'
import { nameOf } from './parseSentence'
import { withTypes } from './with-types'

interface PromptPart {
  types: string
  instructions: string
}

/** The same in every request, so that the provider can reuse it from its cache. */
const points = catalogue
  .flatMap(({ points }) => points)
  .filter(isWorthSaying)
  .map((entry) => `${entry.id}: ${nameOf(entry)}`)
  .join('\n')

/** The prompt of an action whose answer has help for each sentence of a text. */
export const withTextHelp = (action: PromptPart, help: PromptPart) =>
  withTypes(
    // both are in the prompt, so the import is only for the editor
    `${action.types.replace(/^import .*\s+/, '')}\n${help.types}`,
    `${action.instructions}\n${help.instructions}\nPoints:\n${points}\n`,
  )
