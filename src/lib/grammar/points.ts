import type { GrammarPoint } from './grammar'

/** Only screens that load later may import this, because it has all texts. */
const files = import.meta.glob<GrammarPoint>(
  '@/assets/data/grammar/points/*.json',
  { eager: true, import: 'default' },
)

export const grammarPoints: ReadonlyMap<string, GrammarPoint> = new Map(
  Object.values(files).map((point) => [point.id, point]),
)
