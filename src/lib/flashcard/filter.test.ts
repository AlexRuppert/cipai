import { CardDirectionEnum } from '@/server/db/schema'
import { describe, expect, test } from 'bun:test'
import {
  changeFilter,
  chooseSkill,
  describeConditions,
  describeLists,
  describeTags,
  isFiltered,
  keepKnownLists,
  keepKnownTags,
  matchesFilter,
  sortCards,
  toggleHsk,
  toggleHskEstimates,
  toggleLevel,
  toggleList,
  toggleTag,
  toggleTurnedOff,
  toggleUntagged,
  type CardFilter,
  type CardOutline,
  type Sort,
} from './filter'
import { groupByDay } from './knowledge'

type Direction = CardOutline['directions'][number]
type Values = Partial<Direction>

const SKILL_START = { Read: 'hanzi', Speak: 'meaning', Listen: 'pinyin' }

const learned: Values = { reps: 3, state: 'reviewing', stability: 50 }

/** A card with the same values for each answer of a skill; skills left out are new. */
function card(
  id: number,
  skills: Partial<Record<keyof typeof SKILL_START, Values>> = {},
  rest: Partial<CardOutline> = {},
): CardOutline {
  return {
    id,
    createdAt: new Date(2026, 0, id),
    pinyin: 'yi1',
    isAi: false,
    isHard: false,
    hsk: 1,
    rank: 1,
    tagIds: [],
    listIds: [],
    directions: CardDirectionEnum.map((direction) => ({
      direction,
      isActive: true,
      reps: 0,
      lapses: 0,
      state: 'new',
      due: new Date(2026, 0, id),
      stability: 0,
      difficulty: 0,
      ...Object.entries(skills).find(([skill]) =>
        direction.startsWith(SKILL_START[skill as keyof typeof SKILL_START]),
      )?.[1],
    })),
    ...rest,
  }
}

const OFF = { isActive: false }

const matching = (cards: CardOutline[], filter: CardFilter) =>
  cards.filter((c) => matchesFilter(c, filter)).map(({ id }) => id)

describe('filter', () => {
  test('tags: any, all or none', () => {
    const cards = [[1], [1, 2], [2], []].map((tagIds, i) =>
      card(i + 1, {}, { tagIds }),
    )
    expect(matching(cards, {})).toEqual([1, 2, 3, 4])
    expect(matching(cards, { tagIds: [1, 2] })).toEqual([1, 2, 3])
    expect(matching(cards, { tagIds: [1, 2], allTags: true })).toEqual([2])
    expect(matching(cards, { untagged: true })).toEqual([4])
  })

  test('lists: any of them, together with the tags', () => {
    const cards = [[1], [1, 2], [3], []].map((listIds, i) =>
      card(i + 1, {}, { listIds, tagIds: i === 1 ? [9] : [] }),
    )
    expect(matching(cards, { listIds: [2, 3] })).toEqual([2, 3])
    expect(matching(cards, { listIds: [1], tagIds: [9] })).toEqual([2])
    const lists = [
      { id: 1, name: 'Book', parentId: null },
      { id: 2, name: 'One', parentId: 1 },
    ]
    const filter = toggleList({ listIds: [2] }, 1)
    expect(describeLists(filter, lists)).toEqual(['Book or Book · One'])
    expect(keepKnownLists(filter, lists)).toBe(filter)
    // a list that is gone would hide every card
    expect(keepKnownLists({ listIds: [5] }, lists)).toEqual({})
    expect(toggleList({ listIds: [1] }, 1)).toEqual({})
  })

  test('HSK: any of the chosen levels', () => {
    const cards = [1, 2, 3, 0].map((hsk, i) => card(i + 1, {}, { hsk }))
    expect(matching(cards, { hsk: [1, 3] })).toEqual([1, 3])
    expect(matching(cards, { hsk: [7] })).toEqual([])
    const filter = toggleHsk({ hsk: [2] }, 7)
    expect(filter).toEqual({ hsk: [2, 7] })
    expect(describeConditions(filter)).toEqual([
      { label: 'HSK 2', without: { hsk: [7] } },
      { label: 'HSK 7–9', without: { hsk: [2] } },
    ])
  })

  test('HSK: words that are only estimated to have a chosen level, if wanted', () => {
    const cards = [
      card(1, {}, { hsk: 2, rank: 9000 }),
      card(2, {}, { hsk: 999_999, rank: 900 }),
      card(3, {}, { hsk: 999_999, rank: 9000 }),
      card(4, {}, { hsk: 999_999, rank: 999_999 }),
    ]
    expect(matching(cards, { hsk: [2] })).toEqual([1])
    const filter = toggleHskEstimates({ hsk: [2] })
    expect(matching(cards, filter)).toEqual([1, 2])
    expect(matching(cards, toggleHsk(filter, 7))).toEqual([1, 2, 3])
    expect(describeConditions(filter)).toEqual([
      { label: 'HSK 2', without: {} },
      { label: '≈ estimated', without: { hsk: [2] } },
    ])
    expect(toggleHskEstimates(filter)).toEqual({ hsk: [2] })
    // without a level, there is nothing to estimate
    expect(toggleHskEstimates({})).toEqual({})
    expect(toggleHsk(filter, 2)).toEqual({})
  })

  test('a word is known as well as its weakest answer that was reviewed', () => {
    const cards = [
      card(1),
      card(2, { Read: learned }), // Speak and Listen are unlocked but new
      card(3, { Read: learned, Listen: { ...learned, stability: 2 } }),
    ]
    expect(matching(cards, { levels: [0] })).toEqual([1])
    expect(matching(cards, { levels: [3] })).toEqual([2])
    expect(matching(cards, { levels: [0, 1] })).toEqual([1, 3])
  })

  test('a skill looks only at its own answers, once they are unlocked', () => {
    const cards = [
      card(1),
      card(2, { Read: learned }),
      card(3, { Read: learned, Listen: { ...learned, stability: 2 } }),
      card(4, { Read: learned, Listen: { ...learned, isActive: false } }),
    ]
    expect(matching(cards, { skill: 'Listen' })).toEqual([2, 3])
    expect(matching(cards, { skill: 'Listen', levels: [0] })).toEqual([2])
    expect(matching(cards, { skill: 'Listen', levels: [1] })).toEqual([3])
    expect(matching(cards, { skill: 'Read', levels: [3] })).toEqual([2, 3, 4])
  })

  test('excluded words keep their level, but are not new and have no skill', () => {
    const off = { ...learned, ...OFF, lapses: 3 }
    const cards = [
      card(1, { Read: learned }),
      card(2, { Read: learned, Listen: OFF }),
      card(3, { Read: off, Speak: OFF, Listen: OFF }),
      card(4, { Read: OFF, Speak: OFF, Listen: OFF }),
    ]
    expect(matching(cards, { turnedOff: 'all' })).toEqual([3, 4])
    expect(matching(cards, { turnedOff: 'some' })).toEqual([2])
    expect(matching(cards, { levels: [3] })).toEqual([1, 2, 3])
    expect(matching(cards, { levels: [0] })).toEqual([])
    expect(matching(cards, { skill: 'Read' })).toEqual([1, 2])
    // leads to practice, which leaves them out
    expect(matching(cards, { oftenForgotten: true })).toEqual([])
  })

  test('"Excluded" and a skill exclude each other', () => {
    expect(toggleTurnedOff({ skill: 'Read' }, 'all')).toEqual({
      turnedOff: 'all',
    })
    expect(toggleTurnedOff({ turnedOff: 'all' }, 'all')).toEqual({})
    expect(chooseSkill({ turnedOff: 'all' }, 'Read')).toEqual({ skill: 'Read' })
    expect(chooseSkill({ turnedOff: 'all' })).toEqual({ turnedOff: 'all' })
    const both: CardFilter = { turnedOff: 'some', skill: 'Read' }
    expect(toggleTurnedOff({ skill: 'Read' }, 'some')).toEqual(both)
    expect(chooseSkill({ turnedOff: 'some' }, 'Read')).toEqual(both)
    expect(describeConditions({ turnedOff: 'all' })).toEqual([
      { label: 'Excluded', without: {} },
    ])
  })

  test('often forgotten counts single answers, and conditions combine', () => {
    const cards = [
      card(1, { Read: { ...learned, lapses: 1 }, Speak: { lapses: 1 } }),
      card(2, { Read: { ...learned, lapses: 2 } }),
      card(3, { Read: { ...learned, lapses: 2 } }, { isAi: true }),
    ]
    expect(matching(cards, { oftenForgotten: true })).toEqual([2, 3])
    expect(matching(cards, { oftenForgotten: true, ai: true })).toEqual([3])
    expect(matching(cards, { oftenForgotten: true, skill: 'Speak' })).toEqual(
      [],
    )
  })
})

describe('order', () => {
  const order = (cards: CardOutline[], sort: Sort, skill?: 'Speak') =>
    sortCards(cards, sort, skill).map(({ id }) => id)

  test('by date added, how well known and how often forgotten', () => {
    const cards = [
      card(1, { Read: { ...learned, lapses: 1, difficulty: 3 } }),
      card(2, { Read: { ...learned, stability: 9, lapses: 1, difficulty: 7 } }),
      card(3),
    ]
    expect(order(cards, 'added')).toEqual([3, 2, 1])
    expect(order(cards, 'known')).toEqual([3, 2, 1])
    expect(order(cards, 'forgotten')).toEqual([2, 1, 3])
  })

  test('by pinyin, whatever the spaces and before looking at tones', () => {
    const cards = ['ni3 men5', 'ni3hao3', 'ni2 hao3', 'ai4'].map((pinyin, i) =>
      card(i + 1, {}, { pinyin }),
    )
    expect(order(cards, 'pinyin')).toEqual([4, 3, 2, 1])
  })

  test('by the next review, of one skill if asked, and never due last', () => {
    const cards = [
      card(1, {
        Read: { ...learned, due: new Date(2026, 1, 1) },
        Speak: { due: new Date(2026, 1, 9) },
      }),
      card(2, {
        Read: { ...learned, due: new Date(2026, 1, 2) },
        Speak: { due: new Date(2026, 1, 3) },
      }),
      card(3),
    ].map((c) => ({
      ...c,
      directions: c.directions.filter(
        (d) => d.direction !== 'pinyin_to_meaning',
      ),
    }))
    const off = { ...card(4), directions: [] }
    expect(order([off, ...cards], 'due')).toEqual([3, 1, 2, 4])
    expect(order(cards, 'due', 'Speak')).toEqual([2, 1, 3])
    // the headings of the scheduled view follow the same dates
    const now = new Date(2026, 1, 3, 12)
    expect(groupByDay(cards, now, 'Speak').map((row) => row.card.id)).toEqual(
      // the third one stays, although Speak is locked
      [3, 2, 1],
    )
  })
})

test('the words not seen for the longest time come first, those never seen last', () => {
  const seen = (id: number, day: number | null) =>
    ({
      id,
      createdAt: new Date(0),
      directions: [
        {
          direction: 'hanzi_to_meaning',
          isActive: true,
          reps: 1,
          state: 'reviewing',
          lastReview: day && new Date(2026, 0, day),
        },
      ],
    }) as unknown as CardOutline
  const cards = [seen(1, null), seen(2, 9), seen(3, 4)]
  expect(sortCards(cards, 'unseen').map(({ id }) => id)).toEqual([3, 2, 1])
})

describe('choosing', () => {
  test('switching everything off leaves an empty filter', () => {
    const on = toggleLevel(toggleTag({}, 5), 1)
    expect(on).toEqual({ tagIds: [5], levels: [1] })
    expect(isFiltered(on)).toBe(true)
    const off = toggleLevel(toggleTag(on, 5), 1)
    expect(off).toEqual({})
    expect(isFiltered(off)).toBe(false)
  })

  test('"all tags" needs two tags, and tags exclude "untagged"', () => {
    const two = changeFilter(toggleTag(toggleTag({}, 5), 3), { allTags: true })
    expect(two).toEqual({ tagIds: [3, 5], allTags: true })
    expect(toggleTag(two, 3)).toEqual({ tagIds: [5] })
    expect(toggleUntagged(two)).toEqual({ untagged: true })
    expect(toggleTag({ untagged: true }, 3)).toEqual({ tagIds: [3] })
  })

  test('deleted tags leave the filter', () => {
    const filter = { tagIds: [3, 5], ai: true }
    expect(keepKnownTags(filter, [{ id: 3 }, { id: 5 }])).toBe(filter)
    expect(keepKnownTags(filter, [{ id: 5 }])).toEqual({
      tagIds: [5],
      ai: true,
    })
    expect(keepKnownTags({ tagIds: [3] }, [])).toEqual({})
  })

  test('tags say whether any or all are needed', () => {
    const tags = [3, 5, 7].map((id) => ({ id, name: `t${id}` }))
    const tagIds = [3, 7]
    expect(describeTags({}, tags)).toEqual([])
    expect(describeTags({ tagIds: [5] }, tags)).toEqual(['t5'])
    expect(describeTags({ tagIds }, tags)).toEqual(['t3 or t7'])
    expect(describeTags({ tagIds, allTags: true }, tags)).toEqual(['t3 and t7'])
  })

  test('every condition besides tags can be taken back alone', () => {
    const filter: CardFilter = { skill: 'Listen', levels: [1, 2], ai: true }
    expect(describeConditions(filter)).toEqual([
      { label: 'Listen', without: { levels: [1, 2], ai: true } },
      { label: 'Shaky', without: { skill: 'Listen', levels: [2], ai: true } },
      {
        label: 'Familiar',
        without: { skill: 'Listen', levels: [1], ai: true },
      },
      { label: 'AI', without: { skill: 'Listen', levels: [1, 2] } },
    ])
  })
})
