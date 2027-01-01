// Numbers as they are said in Chinese, made up by the app to be heard and typed.
import { shuffle } from '../training/certainty'

export const NUMBER_KINDS = [
  'count',
  'large',
  'price',
  'date',
  'time',
  'phone',
] as const
export type NumberKind = (typeof NUMBER_KINDS)[number]

export const KIND_NAMES: Record<
  NumberKind,
  {
    name: string
    /** How it is typed. */
    format: string
    /** Between two parts, such as hours and minutes. */
    separator?: string
  }
> = {
  count: { name: 'Up to 1,000', format: '358' },
  large: { name: 'Large numbers', format: '35000' },
  price: { name: 'Prices', format: '12.5', separator: '.' },
  date: { name: 'Dates', format: 'month/day', separator: '/' },
  time: { name: 'Times', format: '3:20', separator: ':' },
  phone: { name: 'Phone numbers', format: '11 digits' },
}

const DIGITS = '零一二三四五六七八九'
const PINYIN: Record<string, string> = {
  ...Object.fromEntries(
    'ling2 yi1 er4 san1 si4 wu3 liu4 qi1 ba1 jiu3'
      .split(' ')
      .map((pinyin, digit) => [DIGITS[digit]!, pinyin]),
  ),
  两: 'liang3',
  十: 'shi2',
  百: 'bai3',
  千: 'qian1',
  万: 'wan4',
  亿: 'yi4',
  块: 'kuai4',
  毛: 'mao2',
  分: 'fen1',
  月: 'yue4',
  号: 'hao4',
  点: 'dian3',
  半: 'ban4',
  刻: 'ke4',
  差: 'cha4',
  上: 'shang4',
  中: 'zhong1',
  下: 'xia4',
  晚: 'wan3',
  午: 'wu3',
  幺: 'yao1',
}

/** Up to 9,999. */
function group(n: number, isStart: boolean): string {
  let text = ''
  let hasGap = false
  for (const [size, unit] of [
    [1000, '千'],
    [100, '百'],
    [10, '十'],
    [1, ''],
  ] as const) {
    const digit = Math.floor(n / size) % 10
    if (!digit) {
      hasGap ||= !!text
      continue
    }
    if (hasGap) text += '零'
    hasGap = false
    // ten is only said without its one at the beginning
    if (size === 10 && digit === 1 && !text && isStart) text += unit
    else text += (digit === 2 && size >= 100 ? '两' : DIGITS[digit]) + unit
  }
  return text
}

/** A whole number from 1 to below a trillion. */
export function toHanzi(n: number): string {
  let text = ''
  let hasGap = false
  for (const [size, unit] of [
    [1e8, '亿'],
    [1e4, '万'],
    [1, ''],
  ] as const) {
    const part = Math.floor(n / size) % 10_000
    if (!part) {
      hasGap ||= !!text
      continue
    }
    if (text && (hasGap || part < 1000)) text += '零'
    hasGap = false
    text += (part === 2 && unit ? '两' : group(part, !text)) + unit
  }
  return text
}

/** As in 一百五 for 150 and 三万五 for 35,000: the last unit is left out. Null if nobody says it so. */
export function toShortHanzi(n: number): string | null {
  const [, first, second, zeros] = /^([1-9])([1-9])(0+)$/.exec(String(n)) ?? []
  // 二百五 is an insult
  if (!first || !second || !zeros || zeros.length > 3 || n === 250) return null
  const unit = ['百', '千', '万'][zeros.length - 1]!
  return `${first === '2' ? '两' : DIGITS[Number(first)]}${unit}${DIGITS[Number(second)]}`
}

/** 两 before a measure word such as 块 and 点. */
const counted = (n: number) => (n === 2 ? '两' : toHanzi(n))

export interface SpokenNumber {
  kind: NumberKind
  /** What the voice says. */
  charText: string
  pinyinText: string
  /** As one would write it. */
  shown: string
  /** All ways to type it. */
  answers: string[]
  /** What is hard about it. */
  hint?: string
}

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  )
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const SHORT_HINT =
  'The last unit is left out: 一百五 is 150, not 105, which is 一百零五.'

type Draft = Omit<SpokenNumber, 'kind' | 'pinyinText'>

/** Made anew for each question, so there is nothing to remember. */
export function makeNumber(
  kind: NumberKind,
  random: () => number = Math.random,
): SpokenNumber {
  const between = (from: number, to: number) =>
    from + Math.floor(random() * (to - from + 1))
  const isOften = (share: number) => random() < share

  const whole = (n: number, hint?: string): Draft => {
    const short = isOften(0.5) ? toShortHanzi(n) : null
    return {
      charText: short ?? toHanzi(n),
      shown: n.toLocaleString('en-US'),
      answers: [String(n)],
      hint: short ? SHORT_HINT : hint,
    }
  }

  const make: Record<NumberKind, () => Draft> = {
    count() {
      // round ones and those with a zero inside are what is hard
      if (isOften(0.25)) return whole(between(11, 99) * 10)
      if (isOften(0.25)) return whole(between(1, 9) * 100 + between(1, 9))
      return whole(between(11, 999))
    },
    large() {
      // some with a digit in every place, such as 187,223; longer ones are too much to remember
      const n = isOften(0.35)
        ? between(10_001, 999_999)
        : between(11, 999) * 10 ** between(2, 6) + (isOften(0.2) ? 5 : 0)
      const [high, low] = [Math.floor(n / 1e4), n % 1e4]
      return whole(
        n,
        high
          ? `万 is ten thousand: ${high.toLocaleString('en-US')} × 10,000${low ? ` + ${low.toLocaleString('en-US')}` : ''}.`
          : undefined,
      )
    },
    price() {
      const yuan = isOften(0.7) ? between(1, 30) : between(31, 999)
      if (yuan > 100 || isOften(0.3))
        return {
          charText: `${counted(yuan)}块`,
          shown: `¥${yuan}`,
          answers: [String(yuan)],
        }
      const mao = between(1, 9)
      const fen = isOften(0.15) ? between(1, 9) : 0
      const amount = `${yuan}.${mao}${fen || ''}`
      return {
        charText: `${counted(yuan)}块${DIGITS[mao]}${fen ? `毛${DIGITS[fen]}` : ''}`,
        shown: `¥${yuan}.${mao}${fen}`,
        answers: [amount],
        hint: fen
          ? undefined
          : `What follows 块 are tenths: 毛 is left out at the end.`,
      }
    },
    date() {
      const month = between(1, 12)
      const day = between(1, DAYS[month - 1]!)
      return {
        charText: `${toHanzi(month)}月${toHanzi(day)}号`,
        shown: `${MONTHS[month - 1]} ${day}`,
        answers: [`${month}/${day}`],
      }
    },
    time() {
      const hour = between(7, 22)
      const minute = between(0, 11) * 5
      const spoken = (h: number) => counted(((h + 11) % 12) + 1)
      const part =
        hour < 12 ? '上午' : hour < 13 ? '中午' : hour < 18 ? '下午' : '晚上'
      const isBefore = minute >= 45 && isOften(0.4)
      const quarter = isOften(0.5)
      const left = 60 - minute
      const minutes =
        minute === 0
          ? ''
          : minute === 30
            ? '半'
            : minute === 15 && quarter
              ? '一刻'
              : minute < 10
                ? `零${toHanzi(minute)}分`
                : `${toHanzi(minute)}分`
      const two = String(minute).padStart(2, '0')
      const small = ((hour + 11) % 12) + 1
      return {
        charText: isBefore
          ? `差${left === 15 ? '一刻' : `${toHanzi(left)}分`}${spoken(hour + 1)}点`
          : `${part}${spoken(hour)}点${minutes}`,
        shown: `${small}:${two}`,
        // 差五分四点 does not say whether it is morning
        answers: [
          `${small}:${two}`,
          `${isBefore ? (small % 12) + 12 : hour}:${two}`,
        ],
        hint: isBefore
          ? '差 says how much is missing until the full hour.'
          : minutes === '一刻'
            ? '一刻 is a quarter of an hour.'
            : undefined,
      }
    },
    phone() {
      const digits = `1${between(3, 9)}${Array.from({ length: 9 }, () => between(0, 9)).join('')}`
      const groups = [digits.slice(0, 3), digits.slice(3, 7), digits.slice(7)]
      return {
        charText: groups
          .map((part) =>
            [...part]
              .map((digit) => (digit === '1' ? '幺' : DIGITS[Number(digit)]))
              .join(''),
          )
          .join('，'),
        shown: groups.join(' '),
        answers: [digits],
        hint: 'In phone numbers, 1 is said yāo, so that it does not sound like 7.',
      }
    },
  }
  const draft = make[kind]()
  return {
    kind,
    ...draft,
    pinyinText: [...draft.charText].map((char) => PINYIN[char] ?? '').join(''),
  }
}

/** So that 3:05, 03:05 and 12.50 count too. */
const normalize = (typed: string) =>
  typed
    .replaceAll(/(^|[/:])0+(?=\d)/g, '$1')
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '')

export const isRightNumber = (typed: string, { answers }: SpokenNumber) =>
  answers.some((answer) => normalize(answer) === normalize(typed))

/** A round never has the same kind twice in a row if others are left. */
export function spread(kinds: string[], random: () => number = Math.random) {
  const left = shuffle(kinds, random)
  const ordered: string[] = []
  while (left.length) {
    const next = left.findIndex((kind) => kind !== ordered.at(-1))
    ordered.push(...left.splice(Math.max(0, next), 1))
  }
  return ordered
}
