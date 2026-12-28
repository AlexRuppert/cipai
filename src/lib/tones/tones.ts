import {
  convertPinyinToToneMarks,
  isHanzi,
  tokenizePinyin,
} from '@/lib/dictionary/pinyin'

/** 5 is the neutral tone. */
export type Tone = 1 | 2 | 3 | 4 | 5

export interface TonedWord {
  charText: string
  /** As in the dictionary: tone numbers, and without the changes that speaking makes. */
  pinyinText: string
}

export const TONE_NAMES: Record<Tone, string> = {
  1: 'First tone',
  2: 'Second tone',
  3: 'Third tone',
  4: 'Fourth tone',
  5: 'Neutral tone',
}

/** The tones of the dictionary, or null if they do not fit the characters one by one. */
export function writtenTones({ charText, pinyinText }: TonedWord) {
  const chars = [...charText]
  const syllables = tokenizePinyin(pinyinText)
  const isComplete = syllables.join('') === pinyinText.replaceAll(' ', '')
  if (!isComplete || syllables.length !== chars.length) return null
  // 儿 written as "r" is not a syllable of its own
  if (!chars.every(isHanzi) || syllables.some((s) => /^r\d/i.test(s)))
    return null
  return syllables.map((syllable) => Number(syllable.at(-1)) as Tone)
}

/** After 一, these make a date, a rank or a number, where it often stays yī. */
const COUNTED = /^一[一二三四五六七八九十月号日楼级等流班期世线审维手]/
/** Often said without a tone, whatever the dictionary writes, as in 出来 and 看见. */
const WEAK_ENDING = /.[来去见面边里头个了]$/
/** The same for single words, about which voices and dictionaries disagree. */
const VARYING = new Set(
  (
    '知道 因为 父亲 母亲 小姐 客人 老虎 太阳 味道 聪明 干净 新鲜 白天 机会 力量 道理 ' +
    '女士 夫人 主意 多少 大人 运气 生意 打算 政治 教训 反正 报酬 编辑 会计'
  ).split(' '),
)

/** Endings that never have a tone if the dictionary writes none. */
const NEUTRAL_ENDING = /.[们子么的得着了]$/
/** Other words where everybody agrees on it, unlike with 态度 or 任务. */
const NEUTRAL = new Set(
  (
    '妈妈 爸爸 哥哥 姐姐 弟弟 妹妹 爷爷 奶奶 叔叔 太太 星星 娃娃 谢谢 ' +
    '先生 消息 清楚 衣服 休息 姑娘 知识 舒服 收拾 窗户 规矩 功夫 商量 招呼 胳膊 欺负 师傅 亲戚 ' +
    '朋友 明白 名字 学生 麻烦 头发 石头 脾气 棉花 模糊 舌头 糊涂 葡萄 ' +
    '喜欢 晚上 早上 眼睛 耳朵 老实 打扮 嘴巴 委屈 枕头 尾巴 打听 点心 ' +
    '事情 认识 漂亮 丈夫 屁股 钥匙 厉害 客气 木头 豆腐 月亮 故事 告诉 意思 这个 那个 哪个'
  ).split(' '),
)
/** Their tone follows the mood of the speaker. */
const EXCLAMATION = /^[嘿噢嗨哈哎唉嗯哦喂啊呀哇哟]/

/**
 * The tones as they are spoken, for words of one or two syllables. Null if speakers or
 * dictionaries differ, so that nobody is told to have heard something else.
 */
export function heardTones(word: TonedWord): Tone[] | null {
  const { charText } = word
  const written = writtenTones(word)
  if (!written) return null
  const [first, second] = written
  if (!first || first === 5 || written.length > 2) return null
  if (EXCLAMATION.test(charText)) return null
  if (!second) return [first]
  if (second === 5) {
    if (!NEUTRAL.has(charText) && !NEUTRAL_ENDING.test(charText)) return null
  } else {
    if (VARYING.has(charText) || WEAK_ENDING.test(charText)) return null
    // the second of 谈谈 is often weak
    if (charText[0] === charText[1]) return null
  }

  if (charText.startsWith('一') && first === 1) {
    // 个 in 一个 changes it too, although it is spoken without a tone
    if (COUNTED.test(charText) || second === 5) return null
    return [second === 4 ? 2 : 4, second]
  }
  if (charText.startsWith('不') && first === 4 && second === 4) return [2, 4]
  if (first === 3 && second === 3) return [2, 3]
  return [first, second]
}

/** For drawing their shapes: as they are heard if that is certain, otherwise as written. */
export const spokenTones = (word: TonedWord): Tone[] | null =>
  heardTones(word) ?? writtenTones(word)

/** Pinyin with tone marks and a space between syllables, such as "ní hǎo". */
export function withTones(pinyinText: string, tones: Tone[]): string {
  return tokenizePinyin(pinyinText)
    .map((syllable, index) =>
      convertPinyinToToneMarks(syllable.slice(0, -1) + tones[index]),
    )
    .join(' ')
}

/** Why the word sounds different from what the dictionary writes, or null if it does not. */
export function explainChange(word: TonedWord): string | null {
  const written = writtenTones(word)
  const heard = heardTones(word)
  if (!written || !heard || written.join() === heard.join()) return null
  const change = `Written ${withTones(word.pinyinText, written)}, spoken ${withTones(word.pinyinText, heard)}.`
  if (word.charText.startsWith('不'))
    return `${change} Before a fourth tone, 不 is spoken bú.`
  if (word.charText.startsWith('一'))
    return heard[0] === 2
      ? `${change} Before a fourth tone, 一 is spoken yí.`
      : `${change} Before a first, second or third tone, 一 is spoken yì.`
  return `${change} Of two third tones in a row, the first is spoken as a second tone.`
}

/** The neutral tone has no movement; its height depends on the tone before it. */
const NEUTRAL_PITCH: Record<Tone, number> = { 1: 2, 2: 3, 3: 4, 4: 1, 5: 2 }

/** Heights from 1 (low) to 5 (high), as phoneticians write them, for each spoken syllable. */
export function pitches(tones: Tone[]): number[][] {
  return tones.map((tone, index) => {
    if (tone === 1) return [5, 5]
    if (tone === 2) return [3, 5]
    if (tone === 4) return [5, 1]
    if (tone === 5) return [NEUTRAL_PITCH[tones[index - 1] ?? 5]]
    // it rises again only at the end of what is said
    return index < tones.length - 1 ? [2, 1, 1] : [2, 1, 4]
  })
}
