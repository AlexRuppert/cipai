import everyday from './everyday-words.txt' with { type: 'text' }

/**
 * What a learner types, and which words may come first: `query = 词 pin1yin1, 词`. Pinyin
 * tells readings of the same characters apart. `bun run search:snapshot` checks them.
 */
const EXAMPLES = `
吃 = 吃
好 = 好 hao3
打 = 打 da3
东西 = 东西 dong1xi5
都 = 都 dou1
了 = 了 le5
觉 = 觉
银行 = 银行
学 = 学
hao = 好 hao3
hao3 = 好 hao3
chi = 吃
ma = 吗, 妈
shi = 是
shi4 = 是
wo = 我
ni hao = 你好
nihao = 你好
nǐ hǎo = 你好
xuexi = 学习
xué xí = 学习
xue2xi2 = 学习
zhongguo = 中国
peng you = 朋友
dongxi = 东西 dong1xi5
yinhang = 银行
piaoliang = 漂亮
weishenme = 为什么
xi'an = 西安
xi an = 西安
xian = 先, 现, 线
nv = 女
nü er = 女儿
mai = 买, 卖
women = 我们
to eat = 吃
eat = 吃
bank = 银行
beautiful = 美丽, 漂亮, 美
cat = 猫
dog = 狗
why = 为什么
what = 什么
who = 谁
how = 怎么, 怎样, 如何
thing = 东西 dong1xi5, 事
to go = 去
go = 去
come = 来
buy = 买
drink = 喝
water = 水
friend = 朋友
hello = 你好
thank you = 谢谢
thanks = 谢谢
good = 好 hao3
big = 大
small = 小
like = 喜欢, 像
want = 要, 想
know = 知道
to work = 工作
work = 工作
time = 时间, 时候
today = 今天
house = 房子, 家, 屋
home = 家
car = 车, 汽车
book = 书
read = 读, 看, 念
speak = 说
study = 学习, 学
teacher = 老师
student = 学生
school = 学校
money = 钱
expensive = 贵
cheap = 便宜 pian2yi5
hot = 热
cold = 冷
mother = 母亲, 妈妈, 妈
father = 父亲, 爸爸, 爸
child = 孩子
apple = 苹果
rice = 米饭, 米, 大米, 饭
tea = 茶
airport = 机场
doctor = 医生, 大夫 dai4fu5
weather = 天气
because = 因为
but = 但是, 但, 可是
and = 和 he2, 与
one = 一
two = 二, 两
I = 我
you = 你
he = 他, 和 he2
not = 不
very = 很
hungry = 饿
tired = 累
happy = 高兴, 快乐, 幸福
table = 桌子
chair = 椅子
to sleep = 睡觉, 睡
movie = 电影
computer = 电脑, 计算机
delicious = 好吃
question = 问题
can = 能, 会, 可以
language = 语言
English = 英语, 英文
Chinese = 中文, 汉语
China = 中国
river = 河
old = 老, 旧
long = 长 chang2
left = 左, 左边
right = 右, 对, 右边
year = 年
restaurant = 饭店, 餐厅, 饭馆
toilet = 厕所, 洗手间
shoes = 鞋, 鞋子
books = 书
cities = 城市
news = 新闻, 消息
glasses = 眼镜
`

interface SearchExample {
  query: string
  expected: { charText: string; pinyinText?: string }[]
}

const readExamples = (lines: string): SearchExample[] =>
  lines
    .trim()
    .split('\n')
    .map((line) => {
      const [query, words] = line.split(' = ')
      const expected = words.split(', ').map((word) => {
        const [charText, pinyinText] = word.split(' ')
        return { charText, pinyinText }
      })
      return { query, expected }
    })

export const searchExamples = readExamples(EXAMPLES)
/**
 * About 1,150 English words and phrases of everyday life, written without looking at the entries. Not
 * all of them can come first, but their number shows what a change does.
 */
export const everydayWords = readExamples(everyday)

type Word = { charText: string; pinyinText: string }

export const isExpected = (
  { expected }: SearchExample,
  found: Word | undefined,
) =>
  expected.some(
    ({ charText, pinyinText }) =>
      charText === found?.charText &&
      (!pinyinText || pinyinText === found.pinyinText),
  )
