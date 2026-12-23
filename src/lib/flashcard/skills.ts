import { addDays, max, min } from 'date-fns'
import {
  inPractice,
  SKILL_NAMES,
  SKILLS,
  skillOf,
  type Progress,
  type Skill,
} from './directions'

/** So that the answers just seen do not give the next skill away. */
export const NEXT_SKILL_AFTER_DAYS = 1

interface Row extends Progress {
  due: Date
  lastReview?: Date | null
}

export const skillsTurnedOn = (directions: Progress[]): Skill[] =>
  SKILLS.map(({ name }) => name).filter((name) =>
    directions.some((d) => d.isActive && skillOf(d.direction) === name),
  )

/** One skill always stays on, because a word without any would never come up. */
export const isLastOn = (skills: Skill[], skill: Skill) =>
  skills.length === 1 && skills[0] === skill

/** In display order. */
export const toggleSkill = (skills: Skill[], skill: Skill): Skill[] =>
  isLastOn(skills, skill)
    ? skills
    : SKILL_NAMES.filter((name) => skills.includes(name) !== (name === skill))

/** Such as "Read, Speak and Listen". */
export const listSkills = (skills: Skill[]) =>
  skills.join(', ').replace(/, (\w+)$/, ' and $1')

/**
 * Turns on exactly these skills of one card and returns the directions that change.
 * Everything learned stays. What comes up for the first time because of this, turned on
 * or unlocked without Read, waits a day after the last review of the word, and is due at
 * once if there was none.
 */
export function changeSkills<T extends Row>(
  rows: T[],
  skills: Skill[],
  now: Date,
): T[] {
  const after = rows.map((row) => ({
    ...row,
    isActive: skills.includes(skillOf(row.direction)),
  }))
  const names = (all: T[]) => new Set(inPractice(all).map((d) => d.direction))
  const [before, next] = [names(rows), names(after)]
  const reviews = rows.flatMap(({ lastReview }) => lastReview ?? [])
  return after.flatMap((row, i) => {
    const isStarting =
      row.reps === 0 && next.has(row.direction) && !before.has(row.direction)
    if (isStarting) {
      const due = reviews.length
        ? addDays(max(reviews), NEXT_SKILL_AFTER_DAYS)
        : min([row.due, now])
      return [{ ...row, due }]
    }
    return row.isActive === rows[i]!.isActive ? [] : [row]
  })
}
