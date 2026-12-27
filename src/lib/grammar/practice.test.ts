import { describe, expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { joinWords, practicedIn, readWords, type GrammarPoint } from './grammar'
import {
  isRightOrder,
  makeRound,
  questionsAbout,
  type OrderQuestion,
} from './practice'
import { practiceData } from './practice-data'

const folder = 'src/assets/data/grammar/points'
const points: GrammarPoint[] = await Promise.all(
  readdirSync(folder).map((file) => Bun.file(`${folder}/${file}`).json()),
)
const pointOf = (id: string) => points.find((point) => point.id === id)!

const ordersOf = (id: string) =>
  questionsAbout(pointOf(id), practiceData).order as OrderQuestion[]
const orderOf = (id: string, zh: string) =>
  ordersOf(id).find(({ marked }) => joinWords(readWords(marked)) === zh)!
/** The tiles of the question in this order. */
const place = ({ tiles }: OrderQuestion, texts: string) => {
  const left = [...tiles]
  return texts.split(' ').map((text) => {
    const index = left.findIndex(({ words }) => joinWords(words) === text)
    return left.splice(index, 1)[0]!
  })
}

describe('ordering', () => {
  test('moves only the parts of the pattern', () => {
    const question = orderOf('ba', '请把门关上。')
    expect(question.groups[0]).toMatchObject({ isMoved: false })
    expect(question.tiles).toHaveLength(6)
    expect(isRightOrder(question, place(question, '把 门 关 上'))).toBe(true)
    expect(isRightOrder(question, place(question, '关 上 把 门'))).toBe(false)
    expect(isRightOrder(question, place(question, '把 门'))).toBe(false)
  })

  test('accepts other right orders', () => {
    const time = orderOf('time-position', '我今天去商店。')
    expect(isRightOrder(time, place(time, '今天 我 去'))).toBe(true)
    expect(isRightOrder(time, place(time, '我 去 今天'))).toBe(false)
    const speed = orderOf('bi-verb', '他跑得比我快。')
    expect(isRightOrder(speed, place(speed, '他 比 我 跑 得 快'))).toBe(true)
    expect(isRightOrder(speed, place(speed, '他 比 我 快 跑 得'))).toBe(false)
    const doubt = orderOf('nandao', '你难道忘了吗？')
    expect(isRightOrder(doubt, place(doubt, '难道 你 忘了 吗'))).toBe(true)
    const same = orderOf('same-as', '他跟我一样高。')
    expect(isRightOrder(same, place(same, '我 跟 他 一样 高'))).toBe(true)
    expect(isRightOrder(same, place(same, '高 跟 他 一样 我'))).toBe(false)
    const topic = orderOf('topic-first', '这本书我看过。')
    expect(isRightOrder(topic, place(topic, '我 这 本 书 看 过'))).toBe(true)
    expect(isRightOrder(topic, place(topic, '这 本 书 看 我 过'))).toBe(false)
    const both = orderOf('while', '我们一边走一边聊天。')
    expect(isRightOrder(both, place(both, '一边 聊天 一边 走'))).toBe(true)
    expect(isRightOrder(both, place(both, '走 一边 聊天 一边'))).toBe(false)
  })

  test('moves single words if the pattern has no fixed ones', () => {
    const question = orderOf('topic-first', '这本书我看过。')
    expect(question.tiles.length).toBeGreaterThan(3)
  })

  test('always has two parts that do not belong', () => {
    const wrong = points.flatMap((point) =>
      (questionsAbout(point, practiceData).order as OrderQuestion[]).filter(
        ({ tiles, groups }) => {
          const right = groups.filter(({ isMoved }) => isMoved)
          const texts = right.map(({ words }) => joinWords(words))
          const extra = tiles.filter(
            ({ words }) => !texts.includes(joinWords(words)),
          )
          return extra.length !== 2 || tiles.length !== right.length + 2
        },
      ),
    )
    expect(wrong.map(({ marked }) => marked)).toEqual([])
  })

  test('never starts with the answer', () => {
    const solved = points.flatMap((point) =>
      (questionsAbout(point, practiceData).order as OrderQuestion[]).filter(
        (question) =>
          isRightOrder(
            question,
            question.tiles.filter((tile) =>
              question.groups.some(({ words }) => words === tile.words),
            ),
          ),
      ),
    )
    expect(solved.map(({ marked }) => marked)).toEqual([])
  })
})

test('every gap is a fixed word of an example, and its wrong words differ', () => {
  const wrong = Object.entries(practiceData.gaps).flatMap(([id, items]) => {
    const { gap } = questionsAbout(pointOf(id), practiceData)
    const isFine =
      gap.length === items.length &&
      items.every(
        ({ word, wrong }) =>
          new Set([word, ...wrong.map((w) => w.split('|')[0])]).size ===
            wrong.length + 1 &&
          wrong.every((w) => /^\p{Script=Han}+\|([a-z]+[1-5])+$/u.test(w)),
      )
    return isFine ? [] : [id]
  })
  expect(wrong).toEqual([])
})

test('every sentence is asked about, also those that only practice has', () => {
  const lost = points.flatMap((point) => {
    const { gap, order } = questionsAbout(point, practiceData)
    const asked = new Set([...gap, ...order].map(({ marked }) => marked))
    return (point.practice ?? []).filter(
      ({ zh }) => !asked.has(point.marked[zh]!),
    )
  })
  expect(lost).toEqual([])
  expect(points.flatMap(practicedIn).length).toBeGreaterThan(
    points.flatMap(({ examples }) => examples).length,
  )
})

// a single right answer would say too little about a point
test('every point has questions about two different sentences', () => {
  const poor = points
    .filter((point) => makeRound([point], practiceData).length < 2)
    .map(({ id }) => id)
  expect(poor).toEqual([])
})

describe('sentences with the words of the user', () => {
  const own = ['书', '手机', '衣服', '菜'].map((thing, index) => ({
    id: index + 1,
    point: 'ba',
    marked: `我|wo3 把|ba3|把 ${thing}|shu1|object 放|fang4|verb 好|hao3|result 了|le5|了 。`,
    en: 'I put it away.',
    ...(index > 0 && {
      gap: { word: '把', wrong: ['很|hen3', '也|ye3', '都|dou1'] },
    }),
  }))

  test('are asked with their own wrong words', () => {
    const { gap, order } = questionsAbout(pointOf('ba'), practiceData, { own })
    const ofOwn = (questions: typeof gap) =>
      questions.filter(({ ownId }) => ownId)
    expect(ofOwn(gap)).toHaveLength(3)
    expect(ofOwn(order)).toHaveLength(4)
    const second = order.find(({ ownId }) => ownId === 2) as OrderQuestion
    const texts = second.tiles.map(({ words }) => joinWords(words))
    expect(texts).toHaveLength(7)
    expect(texts.filter((text) => '很也都'.includes(text))).toHaveLength(2)
  })

  test('of other points are left out', () => {
    const { order } = questionsAbout(pointOf('bei'), practiceData, { own })
    expect(order.some(({ ownId }) => ownId)).toBe(false)
  })

  test('come first if they are fresh, each once', () => {
    for (let run = 0; run < 20; run++) {
      const round = makeRound([pointOf('ba')], practiceData, {
        own,
        fresh: new Set([1, 2, 3]),
      })
      expect(round).toHaveLength(4)
      expect(
        round
          .slice(0, 3)
          .map(({ ownId }) => ownId)
          .sort(),
      ).toEqual([1, 2, 3])
    }
  })
})

describe('a round', () => {
  test('asks two questions about each of five points, never twice in a row', () => {
    for (let run = 0; run < 20; run++) {
      const round = makeRound(points.slice(run, run + 8), practiceData)
      const ids = round.map(({ id }) => id)
      expect(round).toHaveLength(10)
      expect(new Set(ids).size).toBe(5)
      expect(ids.some((id, index) => id === ids[index + 1])).toBe(false)
      expect(new Set(round.map(({ marked }) => marked)).size).toBe(10)
    }
  })

  test('about one point mixes the kinds', () => {
    for (let run = 0; run < 50; run++) {
      const round = makeRound([pointOf('ba')], practiceData)
      expect(round).toHaveLength(4)
      expect(new Set(round.map(({ kind }) => kind)).size).toBe(3)
    }
  })

  test('without points is empty', () => {
    expect(makeRound([], practiceData)).toEqual([])
  })
})
