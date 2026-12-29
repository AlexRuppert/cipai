import type { PartCharacter } from './part-training'

export interface MeaningPart {
  char: string
  meaning: string
  /** What else is worth knowing about it. */
  hint?: string
  /**
   * Characters in which it really says something about the meaning, the most useful first. With
   * meanings written for this, as the first one in the dictionary is often a rare one.
   */
  examples: PartCharacter[]
  /** Parts with a related meaning, so that neither is a wrong answer for the other. */
  near?: string
}

/** 吃 chi1 eat */
const read = (...examples: string[]): PartCharacter[] =>
  examples.map((example) => {
    const [char = '', pinyin = '', ...meaning] = example.split(' ')
    return { char, pinyin, meaning: meaning.join(' ') }
  })

/**
 * The parts that say something about the meaning of many characters, the most useful first. Each is
 * in at least four characters of HSK 1 to 4 in this role. Others, such as 彳 and 又, are left out:
 * their meaning explains little today.
 */
export const MEANING_PARTS: MeaningPart[] = [
  {
    char: '口',
    meaning: 'mouth',
    hint: 'Also in small words that are only sounds, such as 吗 and 吧.',
    examples: read(
      '吃 chi1 eat',
      '喝 he1 drink',
      '叫 jiao4 call',
      '唱 chang4 sing',
      '咬 yao3 bite',
    ),
    near: '讠饣氵',
  },
  {
    char: '亻',
    meaning: 'person',
    hint: '人 at the side.',
    examples: read(
      '你 ni3 you',
      '他 ta1 he',
      '们 men5 plural of people',
      '住 zhu4 live',
      '休 xiu1 rest',
    ),
    near: '女',
  },
  {
    char: '氵',
    meaning: 'water',
    hint: '水 at the side.',
    examples: read(
      '洗 xi3 wash',
      '河 he2 river',
      '海 hai3 sea',
      '汤 tang1 soup',
      '游 you2 swim',
      '泳 yong3 swimming',
    ),
    near: '冫口',
  },
  {
    char: '讠',
    meaning: 'speech',
    hint: '言 at the side.',
    examples: read(
      '说 shuo1 say',
      '请 qing3 invite',
      '话 hua4 spoken words',
      '谢 xie4 thank',
      '读 du2 read aloud',
      '讲 jiang3 talk',
    ),
    near: '口耳目攵',
  },
  {
    char: '扌',
    meaning: 'hand',
    hint: '手 at the side. Mostly in things that hands do.',
    examples: read(
      '打 da3 hit',
      '找 zhao3 look for',
      '把 ba3 take hold of',
      '推 tui1 push',
      '拉 la1 pull',
      '接 jie1 catch',
    ),
    near: '攵力',
  },
  {
    char: '木',
    meaning: 'tree, wood',
    examples: read(
      '树 shu4 tree',
      '桌 zhuo1 table',
      '椅 yi3 chair',
      '床 chuang2 bed',
      '杯 bei1 cup',
    ),
    near: '艹竹禾',
  },
  {
    char: '辶',
    meaning: 'movement',
    examples: read(
      '过 guo4 pass',
      '进 jin4 go in',
      '送 song4 deliver',
      '近 jin4 near',
      '远 yuan3 far',
    ),
    near: '走足车',
  },
  {
    char: '女',
    meaning: 'woman',
    examples: read(
      '妈 ma1 mother',
      '她 ta1 she',
      '姐 jie3 older sister',
      '妹 mei4 younger sister',
      '奶 nai3 milk',
    ),
  },
  {
    char: '心',
    meaning: 'heart, feeling',
    hint: 'At the side, it is 忄. Also in thoughts.',
    examples: read(
      '想 xiang3 think',
      '忘 wang4 forget',
      '情 qing2 feeling',
      '快 kuai4 happy; fast',
      '怕 pa4 be afraid',
      '忙 mang2 busy',
    ),
  },
  {
    char: '日',
    meaning: 'sun, day',
    examples: read(
      '时 shi2 time',
      '晚 wan3 evening',
      '早 zao3 morning',
      '昨 zuo2 yesterday',
      '晴 qing2 sunny',
    ),
    near: '火冫',
  },
  {
    char: '艹',
    meaning: 'plant, grass',
    examples: read(
      '花 hua1 flower',
      '菜 cai4 vegetable',
      '草 cao3 grass',
      '茶 cha2 tea',
      '药 yao4 medicine',
    ),
    near: '木竹禾饣米',
  },
  {
    char: '纟',
    meaning: 'silk, thread',
    examples: read(
      '线 xian4 thread',
      '红 hong2 red (dyed)',
      '绿 lv4 green (dyed)',
      '纸 zhi3 paper',
    ),
    near: '衤',
  },
  {
    char: '土',
    meaning: 'earth',
    examples: read(
      '地 di4 ground',
      '场 chang3 open field',
      '城 cheng2 city wall',
      '块 kuai4 lump',
    ),
    near: '石阝',
  },
  {
    char: '月',
    meaning: 'body, flesh',
    hint: 'Alone, it is the moon. In most characters it comes from 肉, meat.',
    examples: read(
      '脸 lian3 face',
      '脚 jiao3 foot',
      '腿 tui3 leg',
      '脑 nao3 brain',
      '胖 pang4 fat',
      '肚 du4 belly',
    ),
    near: '目耳页足口扌疒',
  },
  {
    char: '宀',
    meaning: 'roof',
    examples: read(
      '家 jia1 home',
      '室 shi4 room',
      '客 ke4 guest',
      '安 an1 safe',
    ),
    near: '广穴囗阝',
  },
  {
    char: '竹',
    meaning: 'bamboo',
    hint: 'Its form at the top is ⺮.',
    examples: read('笔 bi3 pen', '筷 kuai4 chopsticks', '篮 lan2 basket'),
    near: '木艹',
  },
  {
    char: '钅',
    meaning: 'metal',
    hint: '金 at the side.',
    examples: read(
      '钱 qian2 coin; money',
      '钟 zhong1 bell; clock',
      '银 yin2 silver',
      '铁 tie3 iron',
    ),
    near: '贝刂石',
  },
  {
    char: '饣',
    meaning: 'food',
    hint: '食 at the side.',
    examples: read(
      '饭 fan4 meal',
      '饿 e4 hungry',
      '饱 bao3 full after eating',
      '饺 jiao3 dumpling',
      '馆 guan3 restaurant',
    ),
    near: '米口',
  },
  {
    char: '目',
    meaning: 'eye',
    examples: read(
      '看 kan4 look',
      '眼 yan3 eye',
      '睡 shui4 sleep',
      '睛 jing1 eyeball',
    ),
  },
  {
    char: '足',
    meaning: 'foot',
    examples: read(
      '跑 pao3 run',
      '跳 tiao4 jump',
      '路 lu4 road',
      '踢 ti1 kick',
      '跟 gen1 follow',
    ),
    near: '走辶',
  },
  {
    char: '阝',
    meaning: 'hill or town',
    hint: 'A hill on the left, as in 阳, and a town on the right, as in 都.',
    examples: read(
      '院 yuan4 courtyard',
      '阳 yang2 sunny side; sun',
      '都 du1 capital city',
      '邻 lin2 neighbor',
    ),
    near: '土石广',
  },
  {
    char: '疒',
    meaning: 'illness',
    examples: read(
      '病 bing4 ill',
      '疼 teng2 hurt',
      '痛 tong4 pain',
      '瘦 shou4 thin',
    ),
  },
  {
    char: '力',
    meaning: 'strength',
    examples: read(
      '动 dong4 move',
      '加 jia1 add',
      '助 zhu4 help',
      '努 nu3 make an effort',
    ),
    near: '扌',
  },
  {
    char: '刂',
    meaning: 'knife',
    hint: '刀 at the side.',
    examples: read(
      '刻 ke4 carve',
      '刮 gua1 scrape',
      '刷 shua1 brush off',
      '划 hua4 cut; mark off',
    ),
  },
  {
    char: '衤',
    meaning: 'clothes',
    hint: '衣 at the side.',
    examples: read(
      '裤 ku4 trousers',
      '裙 qun2 skirt',
      '衬 chen4 lining',
      '衫 shan1 shirt',
      '被 bei4 quilt',
      '袜 wa4 socks',
    ),
  },
  {
    char: '贝',
    meaning: 'money',
    hint: 'A shell. Shells were once used as money.',
    examples: read(
      '费 fei4 spend; fee',
      '赚 zhuan4 earn',
      '赢 ying2 win',
      '货 huo4 goods',
    ),
    near: '钅',
  },
  {
    char: '火',
    meaning: 'fire',
    hint: 'At the bottom, it is often 灬.',
    examples: read(
      '热 re4 hot',
      '灯 deng1 lamp',
      '烧 shao1 burn',
      '烤 kao3 roast',
      '炒 chao3 stir-fry',
    ),
  },
  {
    char: '犭',
    meaning: 'animal',
    hint: '犬, dog, at the side.',
    examples: read(
      '狗 gou3 dog',
      '猫 mao1 cat',
      '猪 zhu1 pig',
      '猴 hou2 monkey',
    ),
  },
  {
    char: '冫',
    meaning: 'ice, cold',
    examples: read('冷 leng3 cold', '凉 liang2 cool', '冬 dong1 winter'),
    near: '氵',
  },
  {
    char: '走',
    meaning: 'walk',
    examples: read(
      '起 qi3 get up',
      '超 chao1 overtake',
      '越 yue4 get over',
      '赶 gan3 hurry after',
      '趟 tang4 a trip',
    ),
    near: '足辶',
  },
  {
    char: '禾',
    meaning: 'grain',
    examples: read(
      '种 zhong4 plant seeds',
      '租 zu1 rent (once paid in grain)',
      '香 xiang1 fragrant',
    ),
    near: '米艹',
  },
  {
    char: '米',
    meaning: 'rice',
    examples: read('糖 tang2 sugar', '糕 gao1 cake', '粉 fen3 powder; flour'),
  },
  {
    char: '车',
    meaning: 'vehicle',
    examples: read(
      '辆 liang4 measure word for vehicles',
      '轻 qing1 light (once a light cart)',
      '转 zhuan4 turn',
      '输 shu1 transport',
    ),
  },
  {
    char: '耳',
    meaning: 'ear',
    examples: read(
      '闻 wen2 hear; smell',
      '聊 liao2 chat',
      '聪 cong1 quick to understand',
    ),
  },
  {
    char: '石',
    meaning: 'stone',
    examples: read(
      '碗 wan3 bowl',
      '破 po4 broken',
      '矿 kuang4 mine',
      '硬 ying4 hard',
    ),
  },
  {
    char: '页',
    meaning: 'head',
    hint: 'Alone, it is a page.',
    examples: read(
      '颜 yan2 face; color',
      '顾 gu4 look back; look after',
      '顶 ding3 top of the head',
    ),
  },
  {
    char: '广',
    meaning: 'building',
    examples: read('店 dian4 shop', '座 zuo4 seat', '厅 ting1 hall'),
    near: '宀穴囗',
  },
  {
    char: '穴',
    meaning: 'hole, cave',
    examples: read(
      '空 kong1 empty',
      '穿 chuan1 go through; wear',
      '窗 chuang1 window',
    ),
    near: '宀广土',
  },
  {
    char: '囗',
    meaning: 'enclosure',
    hint: 'It goes all the way round, unlike 口.',
    examples: read(
      '国 guo2 country',
      '园 yuan2 garden',
      '图 tu2 picture; map',
      '围 wei2 surround',
    ),
  },
  {
    char: '攵',
    meaning: 'hit, act',
    examples: read(
      '教 jiao1 teach',
      '放 fang4 put; let go',
      '收 shou1 collect',
      '改 gai3 change',
    ),
    near: '扌讠刂',
  },
  {
    char: '礻',
    meaning: 'spirit, blessing',
    hint: '示 at the side. One stroke less than 衤, clothes.',
    examples: read(
      '礼 li3 ceremony; gift',
      '祝 zhu4 wish well',
      '福 fu2 good fortune',
      '社 she4 community',
    ),
  },
]

export const isNear = (a: MeaningPart, b: MeaningPart) =>
  !!a.near?.includes(b.char) || !!b.near?.includes(a.char)
