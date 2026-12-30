import * as lookupDictionaryTs from '@/../llm/system-prompts/lookup-dictionary.ts?raw'
import * as lookupDictionary from '@/../llm/system-prompts/lookup-dictionary.md?raw'
import * as explainWordTs from '@/../llm/system-prompts/explain-word.ts?raw'
import * as explainWord from '@/../llm/system-prompts/explain-word.md?raw'
import * as compareWordsTs from '@/../llm/system-prompts/compare-words.ts?raw'
import * as compareWords from '@/../llm/system-prompts/compare-words.md?raw'
import * as memoryAidTs from "@/../llm/system-prompts/memory-aid.ts?raw"
import * as memoryAid from "@/../llm/system-prompts/memory-aid.md?raw"
import * as characterAidTs from '@/../llm/system-prompts/character-aid.ts?raw'
import * as characterAid from '@/../llm/system-prompts/character-aid.md?raw'
import * as writeTextTs from '@/../llm/system-prompts/write-text.ts?raw'
import * as writeText from '@/../llm/system-prompts/write-text.md?raw'
import * as explainSentenceTs from '@/../llm/system-prompts/explain-sentence.ts?raw'
import * as explainSentence from '@/../llm/system-prompts/explain-sentence.md?raw'
import * as wordFamilyTs from '@/../llm/system-prompts/word-family.ts?raw'
import * as wordFamily from '@/../llm/system-prompts/word-family.md?raw'
import * as tagWordsTs from '@/../llm/system-prompts/tag-words.ts?raw'
import * as tagWords from '@/../llm/system-prompts/tag-words.md?raw'
import * as grammarSentencesTs from '@/../llm/system-prompts/grammar-sentences.ts?raw'
import * as grammarSentences from '@/../llm/system-prompts/grammar-sentences.md?raw'
import * as mixedPracticeTs from '@/../llm/system-prompts/mixed-practice.ts?raw'
import * as mixedPractice from '@/../llm/system-prompts/mixed-practice.md?raw'
import * as readDrawingTs from '@/../llm/system-prompts/read-drawing.ts?raw'
import * as readDrawing from '@/../llm/system-prompts/read-drawing.md?raw'
import * as suggestWordsTs from '@/../llm/system-prompts/suggest-words.ts?raw'
import * as suggestWords from '@/../llm/system-prompts/suggest-words.md?raw'
import * as prepareTextTs from "@/../llm/system-prompts/prepare-text.ts?raw"
import * as prepareText from "@/../llm/system-prompts/prepare-text.md?raw"
import * as textHelpTs from "@/../llm/system-prompts/text-help.ts?raw"
import * as textHelp from "@/../llm/system-prompts/text-help.md?raw"
import * as missionGoalsTs from '@/../llm/system-prompts/mission-goals.ts?raw'
import * as missionGoals from '@/../llm/system-prompts/mission-goals.md?raw'
import * as missionDialogueTs from '@/../llm/system-prompts/mission-dialogue.ts?raw'
import * as missionDialogue from '@/../llm/system-prompts/mission-dialogue.md?raw'
import * as missionTurnTs from '@/../llm/system-prompts/mission-turn.ts?raw'
import * as missionTurn from '@/../llm/system-prompts/mission-turn.md?raw'
import * as missionReviewTs from '@/../llm/system-prompts/mission-review.ts?raw'
import * as missionReview from '@/../llm/system-prompts/mission-review.md?raw'
import { withTextHelp } from "./text-help-prompt"
import { withTypes } from './with-types'

const help = { types: textHelpTs.default, instructions: textHelp.default }

export const systemPrompts = {
  lookupDictionary: withTypes(
    lookupDictionaryTs.default,
    lookupDictionary.default,
  ),
  explainWord: withTypes(explainWordTs.default, explainWord.default),
  explainSentence: withTypes(
    explainSentenceTs.default,
    explainSentence.default,
  ),
  compareWords: withTypes(compareWordsTs.default, compareWords.default),
  memoryAid: withTypes(memoryAidTs.default, memoryAid.default),
  characterAid: withTypes(characterAidTs.default, characterAid.default),
  wordFamily: withTypes(wordFamilyTs.default, wordFamily.default),
  tagWords: withTypes(tagWordsTs.default, tagWords.default),
  grammarSentences: withTypes(
    grammarSentencesTs.default,
    grammarSentences.default,
  ),
  mixedPractice: withTypes(mixedPracticeTs.default, mixedPractice.default),
  readDrawing: withTypes(readDrawingTs.default, readDrawing.default),
  suggestWords: withTypes(suggestWordsTs.default, suggestWords.default),
  missionGoals: withTypes(missionGoalsTs.default, missionGoals.default),
  missionDialogue: withTypes(missionDialogueTs.default, missionDialogue.default),
  missionTurn: withTypes(missionTurnTs.default, missionTurn.default),
  missionReview: withTypes(missionReviewTs.default, missionReview.default),
  writeText: withTextHelp(
    { types: writeTextTs.default, instructions: writeText.default },
    help,
  ),
  prepareText: withTextHelp(
    { types: prepareTextTs.default, instructions: prepareText.default },
    help,
  ),
}
