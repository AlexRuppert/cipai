// What speech recognition wrote down for a number, as one would type it. Browsers mix digits and Hanzi.
import type { NumberKind } from './numbers'

const DIGITS: Record<string, string> = Object.fromEntries(
  ['零〇', '一幺', '二两', '三', '四', '五', '六', '七', '八', '九'].flatMap(
    (chars, digit) => [...chars].map((char) => [char, String(digit)]),
  ),
)
const SAME: Record<string, string> = {
  點: '点',
  塊: '块',
  元: '块',
  圆: '块',
  圓: '块',
  角: '毛',
  號: '号',
  日: '号',
  兩: '两',
  萬: '万',
  億: '亿',
  '-': '/',
}
const UNITS = [
  ['亿', 1e8],
  ['万', 1e4],
  ['千', 1e3],
  ['百', 100],
  ['十', 10],
] as const

const toDigits = (text: string) =>
  text.replace(/[零〇一幺二两三四五六七八九]/g, (char) => DIGITS[char]!)

/** From `18万7223`, `三万五` or `18.7万`; null if it is no whole number. */
function readWhole(text: string): number | null {
  const unit = UNITS.find(([name]) => text.includes(name))
  if (!unit) {
    const digits = toDigits(text)
    return /^\d+(\.\d+)?$/.test(digits) ? Number(digits) : null
  }
  const [name, size] = unit
  const at = text.lastIndexOf(name)
  const before = text.slice(0, at).replace(/^[零〇]/, '')
  const after = text.slice(at + 1)
  const high = before ? readWhole(before) : size === 10 ? 1 : null
  // the last unit is left out, as in 三万五
  const isShort = size > 10 && /^[^零〇0十]$/.test(after)
  const low = after ? readWhole(after) : 0
  if (high === null || low === null || low >= size) return null
  return Math.round(high * size) + (isShort ? (low * size) / 10 : low)
}

const wholeText = (text: string): string | null => {
  const value = readWhole(text)
  return value !== null && Number.isInteger(value) ? String(value) : null
}

function readPrice(text: string): string | null {
  const plain = text.replace(/^¥/, '').replace(/钱$/, '')
  const [, yuan, rest = ''] =
    /^(.+?)块(.*)$/.exec(plain) ?? /^(.+?)点(.+)$/.exec(plain) ?? []
  if (!yuan) return /^\d+\.\d+$/.test(plain) ? plain : wholeText(plain)
  // 12.5元
  if (!rest && /^\d+\.\d+$/.test(yuan)) return yuan
  const whole = wholeText(yuan)
  const digits = toDigits(rest)
  const fen = /^0?(\d)分$/.exec(digits)
  const parts = /^(\d)(?:毛)?(?:(\d)分?)?$/.exec(digits)
  if (!whole || (rest && !fen && !parts)) return null
  if (fen) return `${whole}.0${fen[1]}`
  return parts ? `${whole}.${parts[1]}${parts[2] ?? ''}` : whole
}

function readDate(text: string): string | null {
  const [, month, day] = /^(.+?)[月/](.+?)号?$/.exec(text) ?? []
  const parts = [month, day].map((part) => part && wholeText(part))
  return parts.every(Boolean) ? parts.join('/') : null
}

function readTime(text: string): string | null {
  const plain = text
    .replace(/^(上午|早上|中午|下午|晚上|凌晨|傍晚)/, '')
    .replaceAll('一刻', '15分')
    .replaceAll('三刻', '45分')
    .replaceAll('分钟', '分')
    .replace(/点[钟整]$/, '点')
  const write = (hour: string | null, minute: string | null) =>
    hour && minute && Number(hour) < 25 && Number(minute) < 60
      ? `${hour}:${minute.padStart(2, '0')}`
      : null
  const early = /^差(.+?)分(.+)点$/.exec(plain)
  // 四点差五分
  const late = /^(.+)点差(.+?)分$/.exec(plain)
  const [missing, hour] = late ? [late[2], late[1]] : [early?.[1], early?.[2]]
  if (missing && hour) {
    const [full, minutes] = [wholeText(hour), wholeText(missing)]
    if (!full || !minutes) return null
    return write(String(Number(full) - 1 || 12), String(60 - Number(minutes)))
  }
  const [, hours, minutes = ''] = /^(.+?)[点:](.*?)分?$/.exec(plain) ?? []
  if (!hours) return null
  return write(
    wholeText(hours),
    minutes === '半' ? '30' : minutes ? wholeText(minutes) : '0',
  )
}

/** Null if it is not understood as a number of this kind. */
export function readSpokenNumber(
  transcript: string,
  kind: NumberKind,
): string | null {
  const text = transcript
    .normalize('NFKC')
    .replace(/[\s,，、。!?]|\.$/g, '')
    .replace(/./gu, (char) => SAME[char] ?? char)
  switch (kind) {
    case 'count':
    case 'large':
      return wholeText(text)
    case 'price':
      return readPrice(text)
    case 'date':
      return readDate(text)
    case 'time':
      return readTime(text)
    case 'phone': {
      const digits = toDigits(text.replaceAll('/', ''))
      return /^\d+$/.test(digits) ? digits : null
    }
  }
}
