import type { Skill } from '@/lib/flashcard/directions'
import type { FlashcardDirectionsDto } from '@/server/api/fsrs/fsrs.schema'

/** `Hanzi pinyin meaning` per line. Meanings are only used without a dictionary. */
interface WordList {
  tags: string[]
  words: string
}

/**
 * Common HSK 1 and HSK 2 words. Each Hanzi appears once, with a pinyin that the
 * dictionary has. Tags must exist in `tags.ts`.
 */
export const WORD_LISTS: WordList[] = [
  {
    tags: ['HSK 1', 'people'],
    words: `
      我 wo3 I; me
      你 ni3 you
      爸爸 ba4ba5 father
      妈妈 ma1ma5 mother
      儿子 er2zi5 son
      女儿 nv3er2 daughter
      先生 xian1sheng5 Mr.; husband
      老师 lao3shi1 teacher
      学生 xue2sheng5 student
      同学 tong2xue2 classmate
      朋友 peng2you5 friend
      医生 yi1sheng1 doctor`,
  },
  {
    tags: ['HSK 1', 'food'],
    words: `
      茶 cha2 tea
      水 shui3 water
      菜 cai4 dish; vegetable
      米饭 mi3fan4 cooked rice
      水果 shui3guo3 fruit
      苹果 ping2guo3 apple
      杯子 bei1zi5 cup
      吃 chi1 to eat
      喝 he1 to drink`,
  },
  {
    tags: ['HSK 1', 'time'],
    words: `
      今天 jin1tian1 today
      明天 ming2tian1 tomorrow
      昨天 zuo2tian1 yesterday
      现在 xian4zai4 now
      上午 shang4wu3 morning
      中午 zhong1wu3 noon
      下午 xia4wu3 afternoon
      星期 xing1qi1 week
      分钟 fen1zhong1 minute
      时候 shi2hou5 time; moment`,
  },
  {
    tags: ['HSK 1', 'places'],
    words: `
      家 jia1 home; family
      学校 xue2xiao4 school
      饭店 fan4dian4 restaurant
      商店 shang1dian4 shop
      医院 yi1yuan4 hospital
      中国 zhong1guo2 China
      北京 bei3jing1 Beijing`,
  },
  {
    tags: ['HSK 1', 'travel'],
    words: `
      飞机 fei1ji1 airplane
      出租车 chu1zu1che1 taxi
      火车站 huo3che1zhan4 train station`,
  },
  {
    tags: ['HSK 1', 'work&study'],
    words: `
      书 shu1 book
      字 zi4 character
      汉语 han4yu3 Chinese language
      电脑 dian4nao3 computer
      工作 gong1zuo4 job; to work
      学习 xue2xi2 to study
      读 du2 to read
      写 xie3 to write`,
  },
  {
    tags: ['HSK 1', 'verbs'],
    words: `
      看 kan4 to look
      听 ting1 to listen
      说 shuo1 to speak
      来 lai2 to come
      去 qu4 to go
      坐 zuo4 to sit
      住 zhu4 to live
      买 mai3 to buy
      开 kai1 to open
      想 xiang3 to want; to think
      睡觉 shui4jiao4 to sleep
      喜欢 xi3huan5 to like
      认识 ren4shi5 to know`,
  },
  {
    tags: ['HSK 1', 'descriptions'],
    words: `
      大 da4 big
      小 xiao3 small
      多 duo1 many
      冷 leng3 cold
      热 re4 hot
      高兴 gao1xing4 happy
      漂亮 piao4liang5 pretty`,
  },
  {
    tags: ['HSK 1', 'colloquial'],
    words: `
      什么 shen2me5 what
      怎么样 zen3me5yang4 how about
      谢谢 xie4xie5 thank you
      再见 zai4jian4 goodbye
      对不起 dui4bu5qi3 sorry
      没关系 mei2guan1xi5 it does not matter`,
  },
  {
    tags: ['HSK 2', 'people'],
    words: `
      哥哥 ge1ge5 older brother
      姐姐 jie3jie5 older sister
      弟弟 di4di5 younger brother
      妹妹 mei4mei5 younger sister
      孩子 hai2zi5 child
      妻子 qi1zi5 wife
      丈夫 zhang4fu5 husband
      服务员 fu2wu4yuan2 waiter`,
  },
  {
    tags: ['HSK 2', 'food'],
    words: `
      鸡蛋 ji1dan4 egg
      牛奶 niu2nai3 milk
      咖啡 ka1fei1 coffee
      西瓜 xi1gua1 watermelon
      面条 mian4tiao2 noodles
      羊肉 yang2rou4 mutton
      鱼 yu2 fish
      好吃 hao3chi1 tasty`,
  },
  {
    tags: ['HSK 2', 'time'],
    words: `
      早上 zao3shang5 early morning
      晚上 wan3shang5 evening
      去年 qu4nian2 last year
      生日 sheng1ri4 birthday
      时间 shi2jian1 time
      小时 xiao3shi2 hour`,
  },
  {
    tags: ['HSK 2', 'places'],
    words: `
      公司 gong1si1 company
      教室 jiao4shi4 classroom
      房间 fang2jian1 room
      旁边 pang2bian1 beside
      左边 zuo3bian5 left side
      右边 you4bian5 right side`,
  },
  {
    tags: ['HSK 2', 'travel'],
    words: `
      机场 ji1chang3 airport
      宾馆 bin1guan3 hotel
      票 piao4 ticket
      旅游 lv3you2 to travel
      船 chuan2 boat
      公共汽车 gong1gong4qi4che1 bus
      自行车 zi4xing2che1 bicycle`,
  },
  {
    tags: ['HSK 2', 'hobbies'],
    words: `
      运动 yun4dong4 sport
      游泳 you2yong3 to swim
      跳舞 tiao4wu3 to dance
      唱歌 chang4ge1 to sing
      跑步 pao3bu4 to run
      电影 dian4ying3 movie`,
  },
  {
    tags: ['HSK 2', 'work&study'],
    words: `
      考试 kao3shi4 exam
      问题 wen4ti2 question; problem
      意思 yi4si5 meaning
      报纸 bao4zhi3 newspaper
      铅笔 qian1bi3 pencil
      上班 shang4ban1 to go to work`,
  },
  {
    tags: ['HSK 2', 'verbs'],
    words: `
      帮助 bang1zhu4 to help
      准备 zhun3bei4 to prepare
      开始 kai1shi3 to begin
      介绍 jie4shao4 to introduce
      告诉 gao4su5 to tell
      知道 zhi1dao4 to know
      觉得 jue2de5 to feel
      希望 xi1wang4 to hope
      休息 xiu1xi5 to rest
      起床 qi3chuang2 to get up
      找 zhao3 to look for
      给 gei3 to give
      等 deng3 to wait
      卖 mai4 to sell
      送 song4 to deliver; to give
      穿 chuan1 to wear`,
  },
  {
    tags: ['HSK 2', 'descriptions'],
    words: `
      便宜 pian2yi5 cheap
      贵 gui4 expensive
      快 kuai4 fast
      慢 man4 slow
      远 yuan3 far
      近 jin4 near
      忙 mang2 busy
      累 lei4 tired
      新 xin1 new
      可能 ke3neng2 maybe
      已经 yi3jing1 already
      一起 yi1qi3 together
      非常 fei1chang2 very
      因为 yin1wei4 because
      但是 dan4shi4 but
      所以 suo3yi3 so`,
  },
]

/** Entries as AI search saves them. Their parts must be in the lists above. */
export const AI_PHRASES = [
  {
    charText: '你今天想吃什么',
    pinyinText: 'ni3 jin1 tian1 xiang3 chi1 shen2 me5',
    definitions: ['What do you want to eat today?'],
    segments: '你 今天 想 吃 什么',
    tags: ['food', 'colloquial'],
  },
  {
    charText: '明天一起去游泳',
    pinyinText: 'ming2 tian1 yi1 qi3 qu4 you2 yong3',
    definitions: ["Let's go swimming together tomorrow"],
    segments: '明天 一起 去 游泳',
    tags: ['hobbies'],
  },
  {
    charText: '旁边的咖啡非常好喝',
    pinyinText: 'pang2 bian1 de5 ka1 fei1 fei1 chang2 hao3 he1',
    definitions: ['The coffee next door is very good'],
    example: {
      charText: '学校旁边的咖啡非常好喝。',
      pinyinText: 'xue2 xiao4 pang2 bian1 de5 ka1 fei1 fei1 chang2 hao3 he1',
      translation: 'The coffee next to the school is very good.',
    },
    segments: '旁边 咖啡 非常 喝',
    tags: ['food', 'places', 'colloquial'],
  },
]

export type Rating = FlashcardDirectionsDto.Input.Review['rating']
/** One rating for all answers of a skill, or one for each answer. */
type Ratings = Rating | [Rating, Rating]

export interface History {
  /** What to expect, for whoever tests with these words. */
  description: string
  words: string
  /** Extra tags for these words. */
  tags?: string[]
  /** Days by which each word was reviewed earlier than the one before it. */
  spread: number
  /** From the oldest to the newest. */
  reviews: ({ daysAgo: number } & Partial<Record<Skill, Ratings>>)[]
}

/**
 * What the learner did so far. Words that are not listed have never been reviewed. An
 * answer rated Again is asked once more a few minutes later and is then right, as in the
 * app, unless those minutes have not passed yet.
 */
export const HISTORIES: Record<string, History> = {
  missed: {
    description: 'Missed again and again, due now: rate them Easy or Good',
    words: '认识 觉得 告诉 准备 介绍 意思 服务员 怎么样 所以 便宜 漂亮 已经',
    tags: ['difficult'],
    spread: 0.05,
    reviews: [
      { daysAgo: 60, Read: 'again' },
      { daysAgo: 58, Read: 'again' },
      { daysAgo: 55, Read: ['good', 'again'], Speak: 'again' },
      { daysAgo: 51, Read: 'again', Speak: 'good', Listen: 'again' },
      { daysAgo: 45, Read: ['again', 'good'], Speak: 'again', Listen: 'good' },
      { daysAgo: 38, Read: 'again', Listen: 'again' },
      { daysAgo: 31, Read: 'good', Speak: 'again' },
      { daysAgo: 24, Read: 'again', Speak: 'again', Listen: 'again' },
      { daysAgo: 18, Read: 'again', Speak: 'again', Listen: 'again' },
    ],
  },
  due: {
    description: 'Learned normally, the next review is due now',
    words:
      '老师 学生 朋友 医生 水果 杯子 学校 商店 电脑 工作 睡觉 喜欢 飞机 小时 米饭 分钟 饭店 去年 火车站 你今天想吃什么',
    spread: 0.1,
    reviews: [
      { daysAgo: 16, Read: 'good' },
      { daysAgo: 13, Read: 'good', Speak: 'good', Listen: 'good' },
      { daysAgo: 10, Speak: 'good', Listen: 'good' },
    ],
  },
  overdue: {
    description: 'Known once, then not reviewed for three months',
    words: '出租车 生日 报纸',
    spread: 0.5,
    reviews: [
      { daysAgo: 110, Read: 'good' },
      { daysAgo: 107, Read: 'good', Speak: 'good', Listen: 'good' },
      { daysAgo: 95, Read: 'good', Speak: 'good', Listen: 'good' },
    ],
  },
  uneven: {
    description: 'Read well, but Speak, Listen and pinyin are weak',
    words: '鸡蛋 牛奶 西瓜 机场 宾馆 教室 帮助 希望',
    spread: 0.1,
    reviews: [
      { daysAgo: 30, Read: 'good' },
      { daysAgo: 28, Read: ['good', 'again'], Speak: 'again', Listen: 'again' },
      { daysAgo: 19, Read: ['easy', 'again'], Speak: ['good', 'again'] },
      { daysAgo: 12, Read: ['good', 'again'], Speak: 'again', Listen: 'again' },
      { daysAgo: 6, Speak: 'again', Listen: 'again' },
    ],
  },
  soon: {
    description: 'Due within the next two days, to continue after a session',
    words: '听 说 看 读 写 坐 住 买',
    spread: 0.05,
    reviews: [
      { daysAgo: 11, Read: 'good' },
      { daysAgo: 9, Read: 'good', Speak: 'good', Listen: 'good' },
      { daysAgo: 7.5, Speak: 'good', Listen: 'good' },
    ],
  },
  wellKnown: {
    description: 'Always right, due in weeks or months',
    words: '我 你 爸爸 妈妈 茶 水 吃 喝 大 小 今天 明天 家 中国 谢谢 再见',
    spread: 0.5,
    reviews: [
      { daysAgo: 160, Read: 'good' },
      { daysAgo: 157, Read: 'good', Speak: 'good', Listen: 'good' },
      { daysAgo: 146, Read: 'good', Speak: 'good', Listen: 'good' },
      { daysAgo: 112, Read: 'good', Speak: 'good', Listen: 'good' },
      { daysAgo: 25, Read: 'easy', Speak: 'good', Listen: 'easy' },
    ],
  },
  easyAtOnce: {
    description: 'Known before: rated Easy once, now waiting for up to 14 days',
    words: '来 去 书 多 冷 热',
    spread: 0.1,
    reviews: [{ daysAgo: 3, Read: 'easy' }],
  },
  startedYesterday: {
    description: 'First recalled a day ago, so Speak and Listen just unlocked',
    words: '哥哥 姐姐 弟弟 妹妹 孩子 咖啡',
    spread: 0.02,
    reviews: [{ daysAgo: 1.05, Read: 'good' }],
  },
  forgottenNow: {
    description: 'Known, but missed a minute ago in a session that was left',
    words: '中午 下午 房间 考试',
    spread: 0.0001,
    reviews: [
      { daysAgo: 40, Read: 'good' },
      { daysAgo: 37, Read: 'good', Speak: 'good', Listen: 'good' },
      { daysAgo: 28, Read: 'good', Speak: 'good', Listen: 'good' },
      { daysAgo: 0.001, Read: 'again' },
    ],
  },
  learningNow: {
    description: 'New, missed a minute ago: Speak and Listen are still locked',
    words: '丈夫 妻子 铅笔 羊肉',
    spread: 0.0001,
    reviews: [{ daysAgo: 0.001, Read: 'again' }],
  },
}
