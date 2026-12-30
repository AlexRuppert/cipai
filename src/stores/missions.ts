import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import { errorText } from '@/lib/error-text'
import { askDialogue, askGoals, askReview, askTurn } from '@/lib/llm/missions'
import { levelOf } from '@/lib/llm/parseMemoryAid'
import {
  charactersToCompare,
  MISSION_WORDS,
  parseMissions,
  putMission,
  spokenAnswers,
  turnOf,
  withAnswer,
  withoutMisheard,
  withReply,
  type Mission,
  type MissionGoal,
} from '@/lib/missions/mission'
import { hasRecognition } from '@/lib/speech/speech-recognition'
import { writable, writableRaw } from '@/lib/svelte.svelte'
import type { SuggestedWord } from '@/lib/word-lists/suggested-words'
import { llmApiKey } from './app'

const STORAGE_KEY = 'cipai.missions.v1'
const MICROPHONE_KEY = 'cipai.mission-microphone.v1'

interface Asking {
  isBusy?: boolean
  /** Asked without a key. */
  needsKey?: boolean
  error?: string
}

/** What the words and goals are for. */
interface Scene {
  situation: string
  words: SuggestedWord[]
}

/** The last missions, the newest first. Kept on this device only. */
export const missions = writableRaw<Mission[]>(read())
/** What AI does for missions; one request at a time. */
export const missionAsking = writableRaw<Asking>({})
/** Offered to choose from, until there are others or the app is closed. */
export const missionGoals = writableRaw<{
  situation: string
  goals: MissionGoal[]
} | null>(null)
/** What is typed but not sent, also if the user leaves the screen. */
export const missionDraft = writableRaw<{
  id: string
  text: string
  isSpoken: boolean
}>({ id: '', text: '', isSpoken: false })
/** The user wants to answer with the microphone, on this device. */
export const prefersMicrophone = writable<boolean>(readMicrophone())
/** Changes with the user, so that nobody gets the mission of another one. */
let owner = {}

onOtherUser(() => {
  owner = {}
  missionAsking.value = {}
  missionGoals.value = null
  missionDraft.value = { id: '', text: '', isSpoken: false }
  save([])
})

function read(): Mission[] {
  try {
    return parseMissions(
      JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'),
    )
  } catch {
    return []
  }
}

function readMicrophone(): boolean {
  try {
    return hasRecognition() && localStorage.getItem(MICROPHONE_KEY) === '1'
  } catch {
    return false
  }
}

function save(all: Mission[]) {
  missions.value = all
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch (error) {
    console.warn('The mission could not be saved', error)
  }
}

export const saveMission = (mission: Mission) =>
  save(putMission(missions.value, mission))

const findMission = (id: string) =>
  missions.value.find((mission) => mission.id === id)

export function chooseMicrophone(isWanted: boolean) {
  prefersMicrophone.value = isWanted
  try {
    localStorage.setItem(MICROPHONE_KEY, isWanted ? '1' : '0')
  } catch (error) {
    console.warn('The choice could not be saved', error)
  }
}

/** Forgets why there is no answer of AI. */
export function dismissMissionAsking() {
  if (!missionAsking.value.isBusy) missionAsking.value = {}
}

/** Costs the user tokens, so call it only for a tap. Undefined if there is no answer. */
async function ask<T>(request: () => Promise<T>): Promise<T | undefined> {
  if (missionAsking.value.isBusy) return undefined
  if (!llmApiKey.value) {
    missionAsking.value = { needsKey: true }
    return undefined
  }
  const asked = owner
  missionAsking.value = { isBusy: true }
  try {
    const answer = await request()
    if (asked !== owner) return undefined
    missionAsking.value = {}
    return answer
  } catch (error) {
    if (asked === owner) missionAsking.value = { error: errorText(error) }
    return undefined
  }
}

async function loadMaterial() {
  const material = await ReaderApi.getMaterial({
    learning: 0,
    source: 'shaky',
    tagIds: [],
    withNewWords: false,
    isDaily: false,
  })
  if (!material) throw new Error('Your words could not be loaded.')
  return {
    known: material.known.join(' '),
    level: levelOf(material.knownCharacters),
  }
}

/** Three goals for the situation, other than those that are offered already. */
export async function askForGoals(situation: string) {
  const before = missionGoals.value
  const not = before?.situation === situation ? before.goals : []
  const goals = await ask(async () => {
    const { level } = await loadMaterial()
    const found = await askGoals(situation, level, not)
    if (!found.length)
      throw new Error(
        'AI found no goals for this. Describe the situation in another way.',
      )
    return found
  })
  if (goals) missionGoals.value = { situation, goals }
}

/** Has the example dialogue written. Undefined if there is no mission. */
export async function writeMission(
  { situation, words }: Scene,
  goal: MissionGoal,
): Promise<Mission | undefined> {
  const hasMicrophone = prefersMicrophone.value
  const mission = await ask(async (): Promise<Mission> => {
    const scene = {
      ...goal,
      ...(await loadMaterial()),
      situation,
      words: words.slice(0, MISSION_WORDS),
    }
    const { dialogue, opening } = await askDialogue(scene)
    return {
      ...scene,
      id: crypto.randomUUID(),
      dialogue,
      talk: [{ partner: opening }],
      hasMicrophone,
    }
  })
  if (mission) saveMission(mission)
  return mission
}

/** The answer is kept even if AI does not react; then `askForReply` tries again. */
export async function sendAnswer(id: string, said: string, isSpoken: boolean) {
  const mission = findMission(id)
  if (!mission || missionAsking.value.isBusy) return
  saveMission(withAnswer(mission, said, isSpoken))
  missionDraft.value = { id, text: '', isSpoken: false }
  await askForReply(id)
}

export async function askForReply(id: string) {
  const mission = findMission(id)
  if (!mission || turnOf(mission) !== 'partner') return
  const reply = await ask(() => askTurn(mission))
  const current = findMission(id)
  if (reply && current) saveMission(withReply(current, reply))
}

/** Ends the role-play. If it fails, the user can go on. */
export async function reviewMission(id: string) {
  const mission = findMission(id)
  if (!mission) return
  const review = await ask(async () => {
    const answer = await askReview(mission)
    const spoken = spokenAnswers(mission)
    if (!spoken.length) return answer
    return withoutMisheard(
      answer,
      spoken,
      await LocalDictionaryApi.getCharactersPinyin(
        charactersToCompare(answer, spoken),
      ),
    )
  })
  const current = findMission(id)
  if (review && current) saveMission({ ...current, review })
}
