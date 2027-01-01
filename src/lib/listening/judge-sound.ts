import type { ListeningDto } from '@/server/api/listening/listening.schema'
import { normalizePinyin, tokenizePinyin } from '../dictionary/pinyin'
import { spokenTones } from '../tones/tones'

/** One character of what was understood, with all its readings. */
export interface HeardCharacter {
  char: string
  pinyins: string[]
}
/** `other` is the word with the sound that is easily confused. */
export type SoundVerdict = 'right' | 'other' | 'else'

const syllablesOf = (pinyin: string) =>
  tokenizePinyin(normalizePinyin(pinyin)).map((one) => one.replace(/\d$/, ''))

/** Without the tones, which `findToneSlips` compares. */
export function judgeSound(
  heard: HeardCharacter[],
  { words }: Pick<ListeningDto.Pair, 'words'>,
  asked: 0 | 1,
): SoundVerdict {
  const readings = heard.map(({ pinyins }) => pinyins.flatMap(syllablesOf))
  const sounds = (pinyin: string) => {
    const syllables = syllablesOf(pinyin)
    return (
      syllables.length === readings.length &&
      syllables.every((syllable, i) => readings[i]!.includes(syllable))
    )
  }
  if (sounds(words[asked].pinyinText)) return 'right'
  return sounds(words[asked ? 0 : 1].pinyinText) ? 'other' : 'else'
}

/** A syllable with the right sounds in another tone, both with tone numbers. */
export interface ToneSlip {
  expected: string
  heard: string
}

/** For a word whose sounds were right. A tone may be as written or as it is spoken, such as ní hǎo for 你好. */
export function findToneSlips(
  heard: HeardCharacter[],
  word: Pick<ListeningDto.Pair['words'][0], 'charText' | 'pinyinText'>,
): ToneSlip[] {
  const spoken = spokenTones(word)
  return tokenizePinyin(normalizePinyin(word.pinyinText)).flatMap(
    (expected, i) => {
      const plain = expected.replace(/\d$/, '')
      const readings = (heard[i]?.pinyins ?? [])
        .flatMap((pinyin) => tokenizePinyin(normalizePinyin(pinyin)))
        .filter((reading) => reading.replace(/\d$/, '') === plain)
      const isRight = readings.some(
        (reading) =>
          reading === expected || reading === `${plain}${spoken?.[i]}`,
      )
      return isRight || !readings[0] ? [] : [{ expected, heard: readings[0] }]
    },
  )
}
