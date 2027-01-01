import { onOtherUser } from '@/lib/auth/user-change'
import {
  KEPT_ANSWERS,
  SIDES,
  WORDING,
  type Side,
} from '@/lib/listening/wording'
import { writable } from '@/lib/svelte.svelte'
import type { Skill } from '@/lib/tones/settings'
import { createProgress } from '@/lib/training/progress'
import { addAnswer, parseItems } from '@/lib/training/rounds'

const SIDE_KEY = 'cipai.listening.side'
const SKILL_KEY = 'cipai.listening.skill'
const TONES_KEY = 'cipai.listening.tones'

function createListeningProgress(side: Side, skill: Skill) {
  const items = new Set(WORDING[side].items)
  const name = skill === 'hear' ? side : (`say-${side}` as const)
  const progress = createProgress(
    `cipai.listening.${name}.v1`,
    name,
    (stored) => parseItems(stored, items),
  )
  return Object.assign(progress, {
    saveAnswer: (item: string, isRight: boolean) =>
      progress.save(addAnswer(progress.training, item, isRight, KEPT_ANSWERS)),
  })
}

/** Apart, as for tones: who hears a sound well may not say it well. */
export const listeningProgress = {
  hear: {
    sounds: createListeningProgress('sounds', 'hear'),
    numbers: createListeningProgress('numbers', 'hear'),
  },
  speak: {
    sounds: createListeningProgress('sounds', 'speak'),
    numbers: createListeningProgress('numbers', 'speak'),
  },
}

/** What was trained last. */
export const listeningSide = writable<Side>(
  SIDES.find((side) => side === localStorage.getItem(SIDE_KEY)) ?? 'sounds',
)

/** What was chosen last; without speech recognition, only hearing is possible. */
export const listeningSkill = writable<Skill>(
  localStorage.getItem(SKILL_KEY) === 'speak' ? 'speak' : 'hear',
)

/** Whether the tones of a spoken word are checked besides its sounds. */
export const isCheckingTones = writable<boolean>(
  localStorage.getItem(TONES_KEY) === 'true',
)

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch (error) {
    console.warn('The choice could not be saved', error)
  }
}

export function chooseSide(side: Side) {
  listeningSide.value = side
  store(SIDE_KEY, side)
}

export function chooseSkill(skill: Skill) {
  listeningSkill.value = skill
  store(SKILL_KEY, skill)
}

export function checkTones(isOn: boolean) {
  isCheckingTones.value = isOn
  store(TONES_KEY, String(isOn))
}
onOtherUser(() => {
  checkTones(false)
  chooseSide('sounds')
  chooseSkill('hear')
})
