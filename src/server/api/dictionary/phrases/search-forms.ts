import { SIMPLIFIED } from '@/lib/reader/traditional'
import otherWords from './other-words.json'

/** A text to look for in the meanings, and how much later its matches come. */
export interface SearchForm {
  text: string
  /** In doublings of the rank, as all penalties of the ranking. */
  penalty: number
  /** The first or last word of the typed text that is left out here, such as "to" in "to land". */
  dropped?: string
}

const SINGULAR = 3 // "news" is more than several "new"
const IRREGULAR_FORM = 3 // "went" means "go"
const BASE_FORM = 5 // "running" means "run", but "willing" is a word of its own
const DERIVED = 6 // "easily" may help with "easy", but "corner" has nothing to do with "corn"
/** More of them would only be combinations of rare forms. */
const MAX_FORMS = 8

const plain = (text: string) =>
  text.normalize('NFC').replaceAll('\u200b', '').toLowerCase().trim()

/**
 * "to eat (a meal)" and "Eat!" both become "eat", and "Chinese language" is "Chinese" as
 * "English (language)" is "English". The gap in "... River" stays, as it is only for names.
 */
export const essence = (text: string) =>
  plain(text)
    .replaceAll(/\([^)]*\)/g, ' ')
    .replace(/^\s*(\.{3}|…)/, 'x ')
    .replaceAll(/[^\p{L}\p{N}'\s-]/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replace(/^(?:to|a|an|the) (?=.)|(?<=.) language$/g, '')

/** "shoe" for "shoes", because entries have the singular; null if it is not a plural. */
export function singularOf(query: string): string | null {
  const text = essence(query)
  if (!/[a-z]{2}[a-hj-rtv-z]s$/.test(text)) return null
  if (text.endsWith('ies')) return text.replace(/ies$/, 'y')
  return text.replace(/(?<=ch|sh|ss|x)es$|s$/, '')
}

// each base form with what does not follow the rules
const IRREGULAR = new Map(
  `be am is are was were been being|have has had|do did done does|go went gone goes|come came
eat ate eaten|drink drank drunk|sleep slept|buy bought|sell sold|bring brought|think thought|teach taught
catch caught|fight fought|seek sought|sit sat|stand stood|understand understood|get got gotten|write wrote written
speak spoke spoken|say said|tell told|see saw seen|hear heard|know knew known|make made|give gave given
take took taken|find found|lose lost|win won|forget forgot forgotten|feel felt|leave left|meet met|pay paid
send sent|spend spent|lend lent|build built|wear wore worn|drive drove driven|ride rode ridden|fly flew flown
sing sang sung|swim swam swum|begin began begun|run ran|ring rang rung|break broke broken|choose chose chosen
steal stole stolen|freeze froze frozen|fall fell fallen|grow grew grown|throw threw thrown|draw drew drawn
blow blew blown|keep kept|sweep swept|weep wept|hold held|lead led|read read|feed fed|bleed bled|hide hid hidden
bite bit bitten|shake shook shaken|wake woke woken|dig dug|hang hung|stick stuck|strike struck|shoot shot
light lit|slide slid|swear swore sworn|tear tore torn|bend bent|burn burnt|learn learnt|dream dreamt|lie lay lain lying
die dying|tie tying|bear bore born|become became|rise rose risen|sink sank sunk|smell smelt|spill spilt|win winning
child children|man men|woman women|foot feet|tooth teeth|mouse mice|goose geese|wife wives|knife knives|life lives
leaf leaves|half halves|wolf wolves|shelf shelves|thief thieves|person people|good better best|bad worse worst|far farther further`
    .split(/\||\n/)
    .flatMap((line) => {
      const [base = '', ...others] = line.split(' ')
      return others.map((other) => [other, base] as const)
    }),
)
/** They only look like a form of something else. */
const NO_FORMS = new Set(
  'evening during morning nothing something anything everything ceiling wedding hundred sacred shed'.split(
    ' ',
  ),
)

/** "run" and "runne" for "running": what does not exist finds nothing. */
function withoutEnding(word: string, ending: string): string[] {
  const stem = word.slice(0, -ending.length)
  if (!word.endsWith(ending) || stem.length < 3 || !/[aeiouy]/.test(stem))
    return []
  if (stem.endsWith('i')) return [stem.replace(/i$/, 'y')]
  const isDoubled = /([bdgklmnprt])\1$/.test(stem)
  return [stem, isDoubled ? stem.slice(0, -1) : `${stem}e`]
}

/** What the forms of a single English word come from. */
function baseFormsOf(word: string): SearchForm[] {
  if (NO_FORMS.has(word)) return []
  const irregular = IRREGULAR.get(word)
  if (irregular) return [{ text: irregular, penalty: IRREGULAR_FORM }]
  const singular = singularOf(word)
  if (singular) return [{ text: singular, penalty: SINGULAR }]
  const find = (endings: string[], penalty: number) =>
    endings.flatMap((ending) =>
      withoutEnding(word, ending).map((text) => ({ text, penalty })),
    )
  return [
    ...find(['ing', 'ed'], BASE_FORM),
    ...find(['er', 'est', 'ly'], DERIVED),
  ]
}

const OTHER_WORDS = new Map<string, string[]>(
  Object.entries(otherWords).map(([word, others]) => [
    essence(word),
    others.map(essence),
  ]),
)

/**
 * The text and what else it can mean in English: "go" for "went", and "refrigerator" for "fridge",
 * because entries have only one of them. Forms that do not exist do no harm.
 */
export function formsOf(query: string): SearchForm[] {
  const text = essence(query)
  if (!text) return []
  const dropped = plain(query).match(/^(?:to|a|an|the) (?=.)|(?<=.) language$/)
  const words = text.split(' ')
  const others = (form: SearchForm) => [
    form,
    ...(OTHER_WORDS.get(form.text) ?? []).map((other) => ({
      text: other,
      penalty: form.penalty,
    })),
  ]
  // "spoken language" is not "to speak"
  const isLanguage = dropped?.[0] === ' language'
  const bases = (isLanguage ? [] : words).flatMap((word, index) =>
    baseFormsOf(word).map(({ text: base, penalty }) => ({
      text: words.with(index, base).join(' '),
      penalty,
    })),
  )
  const typed = { text, penalty: 0, ...(dropped && { dropped: dropped[0] }) }
  const forms = [typed, ...bases].flatMap(others)
  return forms
    .filter(
      (form, index) =>
        forms.findIndex((other) => other.text === form.text) === index,
    )
    .slice(0, MAX_FORMS)
}

/** Every syllable without its tone. */
const SYLLABLES = new Set(
  `a ai an ang ao ba bai ban bang bao bei ben beng bi bian biang biao bie bin bing bo bu ca cai can cang cao ce cen
ceng cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu
cuan cui cun cuo da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei
en eng er fa fan fang fei fen feng fiao fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang
gui gun guo ha hai han hang hao he hei hen heng hm hng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang
jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui
kun kuo la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve m
ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu n na nai nan nang nao ne nei nen neng ng
ni nian niang niao nie nin ning niu nong nou nu nuan nun nuo nv nve o ou pa pai pan pang pao pei pen peng pi pian piao
pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun r ran rang rao re ren reng ri rong
rou ru rua ruan rui run ruo sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu
shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te tei teng ti tian tiao
tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu
xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun za zai zan zang zao ze zei zen zeng zha
zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan
zui zun zuo`.split(/\s/),
)
const STARTS = new Set(
  [...SYLLABLES].flatMap((syllable) =>
    Array.from(syllable, (_, index) => syllable.slice(0, index + 1)),
  ),
)
const LONGEST_SYLLABLE = 6

/**
 * Whether the letters can be syllables, of which the last one may be unfinished: "zhongg", but not
 * "tomorrow". Looking through the pinyin of all words is by far the slowest part of a search.
 */
export function canBePinyin(letters: string): boolean {
  if (!letters) return false
  // where a syllable can start
  const starts = new Set([0])
  for (const start of starts) {
    if (STARTS.has(letters.slice(start))) return true
    for (let length = 1; length <= LONGEST_SYLLABLE; length++)
      if (SYLLABLES.has(letters.slice(start, start + length)))
        starts.add(start + length)
  }
  return starts.has(letters.length)
}

/** Whether a word is made of whole syllables with a vowel, unlike "learn". */
export const isPinyinWord = (word: string): boolean =>
  !word ||
  Array.from({ length: LONGEST_SYLLABLE }, (_, index) =>
    word.slice(0, index + 1),
  ).some(
    (start) =>
      /[aeiouv]/.test(start) &&
      SYLLABLES.has(start) &&
      isPinyinWord(word.slice(start.length)),
  )

/** "nver" for "nuer", because ü is often typed as u; null without such a syllable. */
export function withUmlaut(pinyin: string): string | null {
  const changed = pinyin.replaceAll(/([nl])u(?![aon])/g, '$1v')
  return changed === pinyin ? null : changed
}

/** The text in simplified characters, or null if it has no others. */
export function simplify(text: string): string | null {
  const simplified = Array.from(
    text,
    (char) => SIMPLIFIED.get(char)?.[0] ?? char,
  ).join('')
  return simplified === text ? null : simplified
}

/** Words that say little about what is meant. */
const FILLERS = new Set(
  `i i'm im me my you your he she it we they is am are be was were do does did a an the to of in on at for with and or
please some any have has can could will would very this that there`.split(
    /\s+/,
  ),
)
export const withoutFillers = (words: string[]) =>
  words.filter((word) => !FILLERS.has(word))

/** How many letters are missing, wrong, too many or swapped; more than `max` is not counted. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let before: number[] = []
  let last = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      const isSame = a[i - 1] === b[j - 1]
      row[j] = Math.min(
        last[j]! + 1,
        row[j - 1]! + 1,
        last[j - 1]! + (isSame ? 0 : 1),
      )
      const isSwapped = i > 1 && j > 1 && a[i - 1] === b[j - 2]
      if (isSwapped && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], before[j - 2]! + 1)
    }
    if (Math.min(...row) > max) return max + 1
    before = last
    last = row
  }
  return last[b.length]!
}

/** Short words are too much alike to guess. */
const maxErrors = ({ length }: string) => (length < 4 ? 0 : length < 7 ? 1 : 2)

/** The word that was probably meant: the most alike one, and of these the one in most entries. */
export function correct(
  word: string,
  known: { term: string; count: number }[],
): string | null {
  const max = maxErrors(word)
  let best: { term: string; errors: number; count: number } | undefined
  for (const { term, count } of known) {
    const errors = distance(word, term, best?.errors ?? max)
    if (errors > max) continue
    if (
      !best ||
      errors < best.errors ||
      (errors === best.errors && count > best.count)
    )
      best = { term, errors, count }
  }
  return best?.term ?? null
}
