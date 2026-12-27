import Check from '@lucide/svelte/icons/check'
import RotateCcw from '@lucide/svelte/icons/rotate-ccw'
import Zap from '@lucide/svelte/icons/zap'
import type { Component } from 'svelte'
import type { ReviewRating } from './review'

interface RatingLook {
  label: string
  /** For the legend. */
  meaning: string
  icon: Component<{ class?: string }>
  iconClass: string
  chosenClass: string
}

export const RATING_LOOKS: Record<ReviewRating, RatingLook> = {
  again: {
    label: 'Again',
    meaning: 'Wrong or not recalled',
    icon: RotateCcw,
    iconClass: 'size-6 text-error-50',
    chosenClass: 'bg-error-500',
  },
  good: {
    label: 'Good',
    meaning: 'Recalled, the normal answer',
    icon: Check,
    iconClass: 'size-8 text-success-400',
    chosenClass: 'bg-success-950',
  },
  easy: {
    label: 'Easy',
    meaning: 'Recalled without any effort, rare',
    icon: Zap,
    iconClass: 'size-5 text-primary-50',
    chosenClass: 'bg-primary-700',
  },
}

/** By the name of the answer; apart from the colors of the ratings. */
export const ANSWER_COLORS: Record<string, { cap: string; part: string }> = {
  Hanzi: { cap: 'bg-amber-700', part: 'bg-amber-950' },
  Pinyin: { cap: 'bg-violet-700', part: 'bg-violet-950' },
  Meaning: { cap: 'bg-sky-700', part: 'bg-sky-950' },
}
