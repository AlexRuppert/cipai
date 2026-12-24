export const WORDS_PER_SEGMENT = 5
const SEGMENTS_PER_STALK = 10

/** Enough for 10,000 words. More would not be told apart on a phone. */
const MAX_STALKS = 200
/** The first stalks stand close by; later ones make a distant forest behind them. */
const NEAR_STALKS = 60

/** The segments of each stalk, for the most words known so far. One word is a start. */
export function growBamboo(words: number): number[] {
  const segments = Math.ceil(words / WORDS_PER_SEGMENT)
  const stalks = Math.ceil(segments / SEGMENTS_PER_STALK)
  return Array.from({ length: Math.min(stalks, MAX_STALKS) }, (_, i) =>
    Math.min(SEGMENTS_PER_STALK, segments - i * SEGMENTS_PER_STALK),
  )
}

export const GROVE_WIDTH = 320
export const GROVE_HEIGHT = 180

/** Room at the sides for leaves. */
const MARGIN = 34
const GOLDEN_RATIO = 0.618034

type Point = [x: number, y: number]

interface DepthStyle {
  name: 'front' | 'middle' | 'back' | 'far' | 'farthest'
  ground: number
  thickness: number
  segmentHeight: number
  leafLength: number
  /** Where the first stalk stands, from 0 (left) to 1. */
  start: number
  stalkColors: string[]
  leafColors: [dark: string, light: string][]
  ringColor: string
}

/** In the order in which stalks are planted. */
const NEAR_DEPTHS: DepthStyle[] = [
  {
    name: 'front',
    ground: 170,
    thickness: 7,
    segmentHeight: 12.4,
    leafLength: 17,
    start: 0.42,
    stalkColors: ['#4f9d4a', '#7fae3f', '#3a9468', '#96b84b', '#2f8a5b'],
    leafColors: [
      ['#2f7d46', '#7cc45a'],
      ['#4b8a33', '#a9cf5c'],
      ['#1f7a5a', '#5cc08a'],
    ],
    ringColor: '#dcebb0',
  },
  {
    name: 'middle',
    ground: 164,
    thickness: 5,
    segmentHeight: 12,
    leafLength: 14,
    start: 0.7,
    stalkColors: ['#2f7a5c', '#4a8450', '#28706a', '#3d8a63'],
    leafColors: [
      ['#1f6350', '#469a72'],
      ['#2f6b45', '#66a263'],
    ],
    ringColor: '#a5cfae',
  },
  {
    name: 'back',
    ground: 159,
    thickness: 3.4,
    segmentHeight: 11.4,
    leafLength: 11,
    start: 0.2,
    stalkColors: ['#2f6470', '#3a7072', '#335c74'],
    leafColors: [
      ['#285866', '#437f84'],
      ['#2c5069', '#4a7488'],
    ],
    ringColor: '#7ba7ac',
  },
]

/** Shorter than the others, so that the moon stays visible. */
const FAR_DEPTHS: DepthStyle[] = [
  {
    name: 'far',
    ground: 157,
    thickness: 1.8,
    segmentHeight: 9.6,
    leafLength: 7,
    start: 0.55,
    stalkColors: ['#345f72', '#3b6876', '#35586f'],
    leafColors: [['#2f586b', '#42707e']],
    ringColor: '#64909c',
  },
  {
    name: 'farthest',
    ground: 155,
    thickness: 1.5,
    segmentHeight: 8.2,
    leafLength: 5.5,
    start: 0.35,
    stalkColors: ['#3a5f76', '#41687c'],
    leafColors: [['#365a70', '#456c80']],
    ringColor: '#5f8798',
  },
]

const NEWEST_COLOR = '#b4d455'

export interface Stalk {
  index: number
  segments: number
  color: string
  leafColors: [dark: string, light: string]
  /** SVG paths, with absolute coordinates only. */
  body: string
  rings: string
  shine: string
  /** The pointed end while the stalk still grows, otherwise empty. */
  shoot: string
  leaves: [dark: string, light: string]
  top: Point
}

export interface Depth {
  name: DepthStyle['name']
  ground: number
  ringColor: string
  stalks: Stalk[]
}

/** From 0 to 1; always the same for the same stalk, so that it never changes its shape. */
function vary(stalk: number, trait: number): number {
  const value = Math.sin(stalk * 127.1 + trait * 311.7 + 1) * 43758.5453
  return value - Math.floor(value)
}

const at = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`

/** A slender leaf from a point; an angle of 0 points to the side, 90 down. */
function leaf([x, y]: Point, side: number, degrees: number, length: number) {
  const angle = (degrees * Math.PI) / 180
  const along = [side * Math.cos(angle), Math.sin(angle)] as const
  const point = (forward: number, across: number): Point => [
    x + (along[0] * forward - along[1] * across) * length,
    y + (along[1] * forward + along[0] * across) * length,
  ]
  const start = at([x, y])
  return `M${start}Q${at(point(0.35, 0.2))} ${at(point(1, 0))}Q${at(point(0.35, -0.12))} ${start}Z`
}

/** Where a stalk stands: its depth, and how many were planted there before it. */
function plant(index: number): { style: DepthStyle; order: number } {
  const isNear = index < NEAR_STALKS
  const depths = isNear ? NEAR_DEPTHS : FAR_DEPTHS
  const position = isNear ? index : index - NEAR_STALKS
  return {
    style: depths[position % depths.length]!,
    order: Math.floor(position / depths.length),
  }
}

function growStalk(index: number, segments: number, isNewest: boolean): Stalk {
  const { style, order } = plant(index)
  // Each next one is planted into a large gap, so none has to move.
  const place = (style.start + order * GOLDEN_RATIO) % 1
  const x = MARGIN + place * (GROVE_WIDTH - 2 * MARGIN)
  const lean = (vary(index, 1) - 0.5) * 8
  const bend = (vary(index, 2) - 0.5) * 12
  const height = style.segmentHeight * (0.88 + vary(index, 3) * 0.14)
  const thickness = style.thickness * (0.85 + vary(index, 4) * 0.3)

  const joint = (i: number): Point => {
    const t = i / SEGMENTS_PER_STALK
    return [x + lean * t + bend * t * t, style.ground - i * height]
  }
  const halfWidth = (i: number) => (thickness / 2) * (1 - i * 0.035)

  let body = ''
  let rings = ''
  let shine = ''
  const leaves: [string, string] = ['', '']

  for (let i = 0; i < segments; i++) {
    const [x0, y0] = joint(i)
    const [x1, y1] = joint(i + 1)
    const [xm, ym] = [(x0 + x1) / 2, (y0 + y1) / 2]
    const wide0 = halfWidth(i) * 1.15
    const wide1 = halfWidth(i + 1) * 1.15
    // The control points pull the sides in between the joints.
    const slim = halfWidth(i + 0.5) * 0.8
    body +=
      `M${at([x0 - wide0, y0])}Q${at([xm - slim, ym])} ${at([x1 - wide1, y1 + 0.7])}` +
      `L${at([x1 + wide1, y1 + 0.7])}Q${at([xm + slim, ym])} ${at([x0 + wide0, y0])}Z`
    rings += `M${at([x1 - wide1, y1 + 0.4])}L${at([x1 + wide1, y1 + 0.4])}`
    const inset = slim * 0.45
    shine += `M${at([x0 - inset, y0 - height * 0.2])}L${at([x1 - inset, y1 + height * 0.25])}`
  }

  const addFan = (i: number, side: number) => {
    const [jointX, jointY] = joint(i)
    const twig: Point = [
      jointX + side * (halfWidth(i) + 2),
      jointY - 1.5 - vary(index, i) * 2,
    ]
    const count = 2 + Math.floor(vary(index, i + 20) * 3)
    const first = -30 + vary(index, i + 40) * 25
    for (let n = 0; n < count; n++) {
      const length =
        style.leafLength * (0.65 + vary(index, i * 7 + n + 60) * 0.35)
      leaves[(n + i) % 2]! += leaf(twig, side, first + n * 28, length)
    }
  }
  for (let i = 1; i <= segments; i++) {
    const side = (i + index) % 2 ? 1 : -1
    const isTop = i > segments - 2
    if (isTop || (i > 2 && (i + index) % 3 === 0)) addFan(i, side)
    if (i === segments && i > 2) addFan(i, -side)
  }

  const top = joint(segments)
  const isGrowing = segments < SEGMENTS_PER_STALK
  const wide = halfWidth(segments)
  const tip: Point = [top[0] + lean * 0.2, top[1] - height * 0.9]
  const shoot = isGrowing
    ? `M${at([top[0] - wide, top[1]])}Q${at([top[0] - wide, top[1] - height * 0.4])} ${at(tip)}` +
      `Q${at([top[0] + wide, top[1] - height * 0.4])} ${at([top[0] + wide, top[1]])}Z`
    : ''

  const pick = <T>(choices: T[], trait: number) =>
    choices[Math.floor(vary(index, trait) * choices.length)]!
  return {
    index,
    segments,
    color: isNewest ? NEWEST_COLOR : pick(style.stalkColors, 5),
    leafColors: pick(style.leafColors, 6),
    body,
    rings,
    shine,
    shoot,
    leaves,
    top,
  }
}

/** The stalks at each depth, the farthest first. */
export function layOutGrove(words: number): Depth[] {
  const grown = growBamboo(words)
  return [...NEAR_DEPTHS, ...FAR_DEPTHS]
    .map((style) => ({
      name: style.name,
      ground: style.ground,
      ringColor: style.ringColor,
      stalks: grown.flatMap((segments, index) =>
        plant(index).style === style
          ? [growStalk(index, segments, index === grown.length - 1)]
          : [],
      ),
    }))
    .filter(({ name, stalks }) => name === 'front' || stalks.length > 0)
    .toReversed()
}

/** How likely each surprise is with the first known word, and with many. */
const SURPRISES = {
  fireflies: [0.15, 0.7],
  bird: [0.08, 0.45],
  butterfly: [0.05, 0.35],
  lantern: [0.03, 0.25],
  panda: [0.02, 0.15],
  shootingStar: [0.01, 0.08],
} as const
export type Surprise = keyof typeof SURPRISES

/** From here on, surprises do not become more likely. */
const MANY_WORDS = 1000
/** The bird sits on the first stalk, once that is tall enough. */
const BIRD_SEGMENTS = 4

const surprises = Object.keys(SURPRISES) as Surprise[]

export function surpriseChances(words: number): Record<Surprise, number> {
  // The logarithm makes early progress count as well.
  const progress = Math.min(1, Math.log(words) / Math.log(MANY_WORDS))
  return Object.fromEntries(
    surprises.map((kind) => {
      const [first, many] = SURPRISES[kind]
      return [kind, first + (many - first) * progress]
    }),
  ) as Record<Surprise, number>
}

/** Luck decides, so the picture can look different each time. */
export function drawSurprises(
  words: number,
  random: () => number = Math.random,
): Surprise[] {
  if (words < 1) return []
  const chances = surpriseChances(words)
  const canPerch = growBamboo(words)[0]! >= BIRD_SEGMENTS
  return surprises.filter(
    (kind) => random() < chances[kind] && (kind !== 'bird' || canPerch),
  )
}
