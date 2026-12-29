// What the account keeps of a training, one item at a time, and how the device holds it.
import type { TrainingDto } from '@/server/api/training/training.schema'
import type { GrammarResults } from '../grammar/results'
import type { MixUps } from '../mix-ups/mix-ups'
import type { WithAnswers } from './choices'
import type { TrainingName } from './trainings'

export type TrainingItem = TrainingDto.Item

/** That can be saved at once. */
export const MAX_ITEMS = 500

export const itemKey = ({
  training,
  item,
}: Pick<TrainingItem, 'training' | 'item'>) => `${training}/${item}`

export const isEmptyItem = ({ answers, isSoon, isLeftOut }: TrainingItem) =>
  !answers.length && !isSoon && !isLeftOut

/** Saving it deletes what is known about the item. */
export function emptyItem(key: string): TrainingItem {
  const [training, item] = key.split('/') as [TrainingName, string]
  return { training, item, answers: [], isSoon: false, isLeftOut: false }
}

export function itemsOf(
  training: Exclude<TrainingName, 'grammar' | 'mix-ups'>,
  { answers, soon, leftOut }: WithAnswers,
): TrainingItem[] {
  const isSoon = new Set(soon)
  const isLeftOut = new Set(leftOut)
  return [...new Set([...Object.keys(answers), ...soon, ...leftOut])].map(
    (item) => ({
      training,
      item,
      answers: answers[item] ?? [],
      isSoon: isSoon.has(item),
      isLeftOut: isLeftOut.has(item),
    }),
  )
}

/** The same training with these items instead of its own. */
export function withItems<T extends WithAnswers>(
  training: T,
  items: TrainingItem[],
): T {
  const answers: Record<string, boolean[]> = {}
  for (const item of items)
    if (
      item.training !== 'grammar' &&
      item.training !== 'mix-ups' &&
      item.answers.length
    )
      answers[item.item] = item.answers
  return {
    ...training,
    answers,
    soon: items.filter(({ isSoon }) => isSoon).map(({ item }) => item),
    leftOut: items.filter(({ isLeftOut }) => isLeftOut).map(({ item }) => item),
  }
}

export const itemsOfGrammar = (results: GrammarResults): TrainingItem[] =>
  Object.entries(results).map(([item, days]) => ({
    training: 'grammar',
    item,
    answers: days,
    isSoon: false,
    isLeftOut: false,
  }))

export const toGrammarResults = (items: TrainingItem[]): GrammarResults =>
  Object.fromEntries(
    items.flatMap((item) =>
      item.training === 'grammar' ? [[item.item, item.answers]] : [],
    ),
  )

export const itemsOfMixUps = (mixUps: MixUps): TrainingItem[] =>
  Object.entries(mixUps).map(([item, answers]) => ({
    training: 'mix-ups',
    item,
    answers: [...answers],
    isSoon: false,
    isLeftOut: false,
  }))

export const toMixUps = (items: TrainingItem[]): MixUps =>
  Object.fromEntries(
    items.flatMap((item) =>
      item.training === 'mix-ups' ? [[item.item, item.answers]] : [],
    ),
  )
