import { omit, unique } from 'radashi'
import type { PhraseSelect, PhrasesPutInput } from './phrases.schema'
import { PhrasesService } from './phrases.service'
function mergeStringArrays(existing: string[] = [], incoming: string[] = []) {
  return unique(incoming.concat(existing).map((item) => item.trim())).filter(
    (value) => value.length > 0,
  )
}
export function resolvePhraseConflict(
  existing: PhraseSelect,
  incoming: PhrasesPutInput,
) {
  //incoming has full example => overwrite
  let exampleCharText = existing.exampleCharText ?? ''
  let examplePinyinText = existing.examplePinyinText ?? ''
  let exampleTranslation = existing.exampleTranslation ?? ''
  if (
    incoming.example?.charText &&
    incoming.example?.pinyinText &&
    incoming.example?.translation
  ) {
    exampleCharText = incoming.example.charText
    examplePinyinText = incoming.example.pinyinText
    exampleTranslation = incoming.example.translation
  }
  let trimmedIncoming = omit(incoming, [
    'charText',
    'pinyinText',
    'example',
    'type',
    'segments',
  ])
  return {
    ...(trimmedIncoming ?? {}),

    definitions: mergeStringArrays(existing.definitions, incoming.definitions),
    exampleCharText,
    examplePinyinText,
    exampleTranslation,
  }
}
