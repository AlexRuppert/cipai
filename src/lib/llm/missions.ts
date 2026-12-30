import type { Mission, MissionGoal } from '@/lib/missions/mission'
import { invoke } from './ai'
import {
  dialogueRequest,
  goalsRequest,
  parseDialogue,
  parseGoals,
  parseReview,
  parseTurn,
  reviewRequest,
  turnRequest,
  type MissionScene,
} from './parseMissions'

/** About twice what the answers took; what is not used costs nothing. */
const MAX_TOKENS = { goals: 300, dialogue: 2000, turn: 500, review: 800 }

export const askGoals = async (
  situation: string,
  level: string,
  not: MissionGoal[],
) =>
  parseGoals(
    await invoke(
      'missionGoals',
      JSON.stringify(goalsRequest(situation, level, not)),
      MAX_TOKENS.goals,
    ),
  )

export const askDialogue = async (scene: MissionScene) =>
  parseDialogue(
    await invoke(
      'missionDialogue',
      JSON.stringify(dialogueRequest(scene)),
      MAX_TOKENS.dialogue,
    ),
  )

export const askTurn = async (mission: Mission) =>
  parseTurn(
    await invoke(
      'missionTurn',
      JSON.stringify(turnRequest(mission)),
      MAX_TOKENS.turn,
    ),
  )

export const askReview = async (mission: Mission) =>
  parseReview(
    await invoke(
      'missionReview',
      JSON.stringify(reviewRequest(mission)),
      MAX_TOKENS.review,
    ),
    mission,
  )
