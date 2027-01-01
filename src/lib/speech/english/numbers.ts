const SMALL =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  )
const TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(
  ' ',
)
const SIZES = [
  [1e9, 'billion'],
  [1e6, 'million'],
  [1e3, 'thousand'],
  [100, 'hundred'],
] as const

function inWords(n: number): string[] {
  if (n < 20) return [SMALL[n]!]
  if (n < 100)
    return [TENS[Math.floor(n / 10)]!, ...(n % 10 ? inWords(n % 10) : [])]
  const [size, name] = SIZES.find(([size]) => n >= size)!
  const rest = n % size
  return [
    ...inWords(Math.floor(n / size)),
    name,
    ...(rest ? [...(rest < 100 ? ['and'] : []), ...inWords(rest)] : []),
  ]
}

function spellNumber(digits: string): string {
  const n = Number(digits)
  // as a year: nineteen ninety-eight, but twenty hundred is not said
  if (/^1[1-9]\d\d$/.test(digits) && n % 100 >= 10)
    return [...inWords(Math.floor(n / 100)), ...inWords(n % 100)].join(' ')
  return inWords(n).join(' ')
}

/** Writes whole numbers, decimals and percentages in a text as words. Very large ones stay. */
export const withNumberWords = (text: string) =>
  text
    // with commas, it is no year
    .replaceAll(/\b\d{1,3}(?:,\d{3}){1,3}\b/g, (digits) =>
      inWords(Number(digits.replaceAll(',', ''))).join(' '),
    )
    .replaceAll(
      /(?<![\d.])(\d{1,12})(?:\.(\d+))?(?![\d.]*\d)(\s?%)?/g,
      (_, whole: string, decimals = '', percent = '') =>
        [
          spellNumber(whole),
          ...(decimals
            ? ['point', ...[...decimals].map((digit) => SMALL[Number(digit)])]
            : []),
          ...(percent ? ['percent'] : []),
        ].join(' '),
    )
