import { joinWords, readWords } from '@/lib/grammar/grammar'

/** What the settings say to compare the voices, from a single word to a long sentence. */
const SAMPLES = {
  weather: {
    words:
      '今天|jin1tian1 天气|tian1qi4 很|hen3 好|hao3 ， 我们|wo3men5 去|qu4 公园|gong1yuan2 走走|zou3zou5 吧|ba5 。',
    translation: 'The weather is nice today, let’s take a walk in the park.',
  },
  question: {
    words: '请问|qing3wen4 ， 地铁站|di4tie3zhan4 怎么|zen3me5 走|zou3 ？',
    translation: 'Excuse me, how do I get to the subway station?',
  },
  tones: {
    words:
      '妈妈|ma1ma5 骑|qi2 马|ma3 ， 马|ma3 慢|man4 ， 妈妈|ma1ma5 骂|ma4 马|ma3 。',
    translation:
      'Mom rides a horse, the horse is slow, mom scolds the horse. All tones of “ma”.',
  },
  story: {
    words:
      '虽然|sui1ran2 外面|wai4mian4 下|xia4 着|zhe5 大|da4 雨|yu3 ， 但是|dan4shi4 他|ta1 还是|hai2shi5 走|zou3 路|lu4 去|qu4 学校|xue2xiao4 。',
    translation: 'Although it is raining hard, he still walks to school.',
  },
  word: {
    words: '图书馆|tu2shu1guan3',
    translation: 'Library. A single word.',
  },
}
export type SampleId = keyof typeof SAMPLES

export const samples = (Object.keys(SAMPLES) as SampleId[]).map((id) => {
  const words = readWords(SAMPLES[id].words)
  return {
    id,
    words,
    text: joinWords(words),
    translation: SAMPLES[id].translation,
  }
})

/** Its recording by a natural voice; made by scripts/record-voices.ts. */
export const recordingName = (voice: string, id: SampleId) =>
  `${voice}-${id}.wav`
