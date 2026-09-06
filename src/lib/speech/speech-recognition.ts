import { LocalDictionaryApi } from '@/lib/api/dictionary'
import { stripPunctuation } from '@/lib/dictionary/dictionary'
import {
  isHanzi,
  normalizePinyin,
  tokenizeChinese,
  tokenizePinyin,
} from '@/lib/dictionary/pinyin'
import { unique } from 'radashi'

const speechRecognitionInstance =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : undefined

// undefined = not yet created, null = unsupported
let recognitionInstance: SpeechRecognition | null | undefined
let currentOnResult:
  | ((result: { transcript: string; confidence: number }) => void)
  | null = null
let currentOnEnd: (() => void) | null = null
let currentOnExclusiveStop: ((id: string) => void) | null = null
let currentOnAudioStart: (() => void) | null = null

export interface PinyinMatch {
  transcribedChar: string
  targetPinyin: string
  matched: {
    isMatched: boolean
    actualMatch: string
  }
}

export interface RecognitionAttemptResult {
  targetPinyin: string
  transcript: string
  isFullMatch: boolean
  matches: PinyinMatch[]
}
//console.log(await LocalDictionaryApi.getCharactersPinyin(['与']))
export async function recognitionAttempt(
  targetPinyin: string,
  result: { transcript: string; confidence: number },
): Promise<RecognitionAttemptResult> {
  const sanitizedTranscript = stripPunctuation(result.transcript)
  const targetPinyinTokens = tokenizePinyin(normalizePinyin(targetPinyin))
  const chars = tokenizeChinese(sanitizedTranscript, '').map(
    (token) => token.char,
  )

  const lookup = await LocalDictionaryApi.getCharactersPinyin(
    chars.filter(isHanzi),
  )
  const mappedChars = chars.map((char) => ({
    char,
    pinyins: unique(lookup.filter((l) => l.char === char).map((l) => l.pinyin)),
  }))

  const matches = targetPinyinTokens.map((pinyin, index) => {
    const isMatched = mappedChars[index]?.pinyins.includes(pinyin) ?? false
    return {
      transcribedChar: mappedChars[index]?.char ?? '',
      targetPinyin: pinyin,
      matched: {
        isMatched,
        actualMatch: mappedChars[index]?.pinyins?.[0] ?? '',
      },
    }
  })

  return {
    targetPinyin: normalizePinyin(targetPinyin),
    transcript: sanitizedTranscript,
    isFullMatch: matches.every((match) => match.matched.isMatched),
    matches,
  }
}

export async function getBestRecognitionsCapabilities() {
  const capabilities = [
    {
      langs: ['zh-CN'],
      processLocally: true,
    },
    {
      langs: ['zh-CN'],
      processLocally: false,
    },
  ]

  const results = await Promise.all(
    capabilities.map(async (capability) => ({
      capability: capability,
      lang: capability.langs[0],
      processLocally: capability.processLocally,
      res: await speechRecognitionInstance?.available(capability),
    })),
  )

  return results.filter((result) => result.res == 'available')?.[0]?.capability
}

export function startRecognition(
  selfId: string,
  onRecognitionResult: (result: {
    transcript: string
    confidence: number
  }) => void,
  onRecognitionEnd: () => void,
  onExclusiveStop: (id: string) => void,
  onAudioStart?: () => void,
): boolean {
  const recognition = getRecognition()
  if (!recognition) return false
  recognition?.stop()
  currentOnExclusiveStop?.(selfId)
  currentOnResult = onRecognitionResult
  currentOnEnd = onRecognitionEnd
  currentOnExclusiveStop = onExclusiveStop
  currentOnAudioStart = onAudioStart ?? null

  recognition.start()
  return true
}

export function stopRecognition() {
  recognitionInstance?.stop()
}

// lazily creates a single shared recognition instance; safe because only one attempt runs at a time
function getRecognition() {
  if (recognitionInstance !== undefined) return recognitionInstance

  if (!speechRecognitionInstance) {
    recognitionInstance = null
    return recognitionInstance
  }

  const recognition = new speechRecognitionInstance()
  recognition.lang = 'zh-CN'
  recognition.continuous = true
  recognition.maxAlternatives = 3

  recognition.addEventListener('result', (event) => {
    const result = [...event.results].at(-1)
    const potentialResult = result?.[0]

    if (potentialResult && potentialResult.transcript.length > 0) {
      currentOnResult?.(potentialResult)
    }
  })

  recognition.onaudiostart = () => {
    currentOnAudioStart?.()
  }

  recognition.onerror = () => {
    currentOnEnd?.()
  }
  recognition.addEventListener('end', () => {
    currentOnEnd?.()
  })

  recognitionInstance = recognition
  return recognitionInstance
}
