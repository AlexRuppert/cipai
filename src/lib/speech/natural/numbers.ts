// How numbers in Arabic digits are read. The natural voice reads only pinyin.
const DIGITS = [...'零一二三四五六七八九']
const PINYIN: Record<string, string> = {
  零: 'ling2',
  一: 'yi1',
  二: 'er4',
  三: 'san1',
  四: 'si4',
  五: 'wu3',
  六: 'liu4',
  七: 'qi1',
  八: 'ba1',
  九: 'jiu3',
  十: 'shi2',
  百: 'bai3',
  千: 'qian1',
  万: 'wan4',
  亿: 'yi4',
  两: 'liang3',
  点: 'dian3',
  分: 'fen1',
  之: 'zhi1',
  到: 'dao4',
}
/** 2 is 两 before these, but 二 in 2月 and 2号. */
const COUNTED_AFTER_2 = /^[个位只张本次天年块杯件条点岁种句家间辆双周千万亿]/

const digitByDigit = (digits: string) =>
  [...digits].map((digit) => DIGITS[Number(digit)]).join('')

/** From 0 to 9999. */
function readGroup(value: number): string {
  let result = ''
  let isGap = false
  for (const [unit, name] of [
    [1000, '千'],
    [100, '百'],
    [10, '十'],
    [1, ''],
  ] as const) {
    const digit = Math.floor(value / unit) % 10
    if (!digit) isGap = !!result
    else {
      result += (isGap ? '零' : '') + DIGITS[digit] + name
      isGap = false
    }
  }
  return result
}

function readWhole(digits: string): string {
  const value = Number(digits)
  if (!value) return '零'
  let result = ''
  for (const [unit, name] of [
    [1e8, '亿'],
    [1e4, '万'],
    [1, ''],
  ] as const) {
    const group = Math.floor(value / unit) % 1e4
    if (!group) continue
    if (result && group < 1000) result += '零'
    result += readGroup(group) + name
  }
  // 15 is 十五, but 115 is 一百一十五
  return result.replace(/^一十/, '十')
}

/** Phone numbers and codes; larger numbers than a trillion are not read as one either. */
const isCode = (digits: string) =>
  /^(0\d|1\d{10}$)/.test(digits) || digits.length > 12

function readNumber(text: string, after: string): string {
  if (text.endsWith('%'))
    return '百分之' + readNumber(text.slice(0, -1), '').replace(/^两/, '二')
  const [whole = '', fraction] = text.replaceAll(',', '').split('.')
  if (fraction !== undefined)
    return `${readWhole(whole)}点${digitByDigit(fraction)}`
  if ((whole.length === 4 && after.startsWith('年')) || isCode(whole))
    return digitByDigit(whole)
  if (whole === '2' && COUNTED_AFTER_2.test(after)) return '两'
  return readWhole(whole)
}

function readTime(hours: string, minutes: string): string {
  const hour = Number(hours) === 2 ? '两' : readWhole(hours)
  if (!Number(minutes)) return `${hour}点`
  return `${hour}点${minutes.startsWith('0') ? '零' : ''}${readWhole(minutes)}分`
}

const TIME = /(?<!\d)([01]?\d|2[0-4]):([0-5]\d)(?![\d:])/g
const RANGE = /(?<=\d%?)\s*[-–~～]\s*(?=\d)/g
const NUMBER = /\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|\d+(?:\.\d+)?%?/g

/** The same text with its numbers in Hanzi. `after` is what follows it. */
export const spellNumbers = (text: string, after = ''): string =>
  text
    .normalize('NFKC')
    .replace(TIME, (_, hours: string, minutes: string) =>
      readTime(hours, minutes),
    )
    .replace(RANGE, '到')
    .replace(NUMBER, (number, at: number, whole: string) =>
      readNumber(number, whole.slice(at + number.length) + after),
    )

/** The pinyin of what `spellNumbers` writes; undefined for other characters. */
export const pinyinOfNumber = (char: string): string | undefined => PINYIN[char]
