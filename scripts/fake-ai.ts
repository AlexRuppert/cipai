/**
 * For `bun run ui --ai`: runs in the page before the app. Sets a key and answers every request
 * to the AI itself, so that trying a screen costs no tokens. `calls` lists what was asked.
 */
export const FAKE_AI = `(() => {
  // a restart passes an empty page, which has no storage
  if (!location.host) return
  localStorage.setItem('cipai.settings.v1', JSON.stringify({ llmApiKey: 'fake' }))
  const online = window.fetch
  window.calls = []
  const example = { sentence: '这是例子。', pinyinToneNumbersText: 'zhe4 shi4 li4zi5.', translation: 'Fake example.' }
  const helpFor = (sentences, words) => ({
    words: words.map((word, n) => ({
      word, key: n === 0, here: 'fake sense here', literal: 'fake + parts',
      frame: '对…' + word + ' fake frame', versus: ['学校', 'fake difference'],
    })),
    names: [['图书馆', 'fake name']],
    sentences: sentences.map((zh, n) => ({
      zh,
      parts: (zh.match(/\\p{Script=Han}{1,3}/gu) ?? []).map((text, i) => [text, 'fake part ' + i]),
      translation: 'Fake prepared translation ' + n + '.',
      grammar: [{ point: 'ba', at: [zh.slice(0, 1)], explanation: 'Fake grammar of the text.' }],
      words: [[zh.slice(1, 3), 'fake phrase']],
      note: 'Fake note.',
      ...(n === 0 && { simple: '我学习。' }),
    })),
  })
  const answer = (input) => {
    if (input.sentences) return helpFor(input.sentences, (input.new + ' ' + input.learning).split(' ').filter(Boolean))
    if (input.theme && input.questions) return { mystery: {
      ask: { words: [['谁', 'shei2'], ['？', '']], en: 'Fake question?' },
      answer: 'Fake answer.',
      proof: '狗',
      story: [[input.questions.at(-1).word, input.questions.at(-1).pinyin], ['猫', 'mao1'], ['狗', 'gou3'], ['鱼', 'yu2']].map((word, n) => ({ words: [word, ['。', '']], en: 'Fake story ' + n + '.' })),
    }, questions: input.questions.map(({ id, kind, word, pinyin }) => {
      const wrong = [['猫', 'mao1'], ['狗', 'gou3'], ['鱼', 'yu2'], ['鸟', 'niao3']]
      const clue = (zh, reading, en) => ({ words: [[zh, reading], ['。', '']], en })
      if (kind === 'riddle') return { id, wrong, clues: [clue('大', 'da4', 'Fake vague clue.'), clue('小', 'xiao3', 'Fake better clue.'), clue('好', 'hao3', 'Fake last clue.')] }
      if (kind === 'reply') return { id, ...clue(word, pinyin, 'Fake chat line.'), replies: [clue('好', 'hao3', 'Fake right reply.'), clue('大', 'da4', 'Fake wrong reply.'), clue('小', 'xiao3', 'Fake wrong reply.')] }
      return {
        id, wrong, en: 'Fake sentence about ' + word + '.',
        words: [['我', 'wo3'], ['有', 'you3'], [word, pinyin], ['和', 'he2'], ['书', 'shu1'], ['。', '']],
        swap: { right: '书', odd: ['山', 'shan1'] },
      }
    }) }
    if (input.points && !input.sentence) return { sentences: Object.entries(input.points).flatMap(([point, { example, count, not }]) =>
      Array.from({ length: count }, (_, n) => ({
        point,
        en: 'Fake sentence ' + calls.length + '.' + n + '.',
        // the example with another first word each time, so that it has all parts
        words: [
          ['猫', '人', '车', '书', '狗', '鱼', '鸟', '花', '树', '山'].map((zh, i) => [zh, ['mao1', 'ren2', 'che1', 'shu1', 'gou3', 'yu2', 'niao3', 'hua1', 'shu4', 'shan1'][i]])[(not.split(' ').length - 4 + n) % 10],
          ...example.split(' ').map((word) => word.includes('|') ? word.split('|') : [word, '']),
        ],
        gap: point === 'ba' ? { word: '把', wrong: [['很', 'hen3'], ['也', 'ye3'], ['都', 'dou1']] } : undefined,
      }))) }
    if (input.mission) {
      const line = (en) => ({ words: [['我', 'wo3'], ['学习', 'xue2xi2'], ['，', ''], ['图书馆', 'tu2shu1guan3'], ['。', '']], en })
      if (input.mission === 'goals') return { goals: ['easy', 'normal', 'hard'].map((kind) => ['Fake ' + (input.not ? 'other ' : '') + kind + ' goal', 'the waiter']) }
      if (input.mission === 'dialogue') return {
        lines: Array.from({ length: 6 }, (_, n) => ({ ...line('Fake dialogue ' + n + '.'), by: n % 2 ? 'learner' : 'partner' })),
        opening: { ...line('Fake opening.'), hint: 'Say something fake' },
      }
      if (input.mission === 'review') return {
        corrections: [{ said: input.talk.find((text) => text.startsWith('learner: ')).slice(9), better: '我喜欢猫。', why: 'Fake reason.' }],
        lacking: [['苹果', 'ping2guo3', 'apple'], ['学不存在', 'xue2bu4cun2zai4', 'fake lacking'], ['猫', 'mao1', 'cat']],
      }
      if (input.talk.at(-1) === 'learner: bad' && !window.hasFailed) { window.hasFailed = true; return {} }
      return { done: input.talk.at(-1) === 'learner: done', ...line('Fake reply, ' + input.left + ' left.'), hint: 'Fake hint ' + input.left }
    }
    if (input.situation) return input.situation === 'nothing' ? { title: '', words: [] } : {
      title: 'Fake situation',
      words: input.not ? [['银行', 'yin2hang2', 'bank'], ['学不完', 'xue2bu4wan2', 'fake further meaning']] : [
        ['学不存在', 'xue2bu4cun2zai4', 'fake meaning; another one'],
        ['图书馆', 'tu2shu1guan3', 'library'],
        ['学习', 'xue2xi2', 'to study'],
        ['行', 'hang2', 'row'],
      ],
    }
    if (input.vocabulary) {
      const has = (name) => input.tags.includes(name)
      const all = input.vocabulary.map(({ n }) => n)
      return { tags: [
        ...input.tags.slice(0, 2).map((name, index) => ({ name, words: all.filter((n) => n % 2 === index || all.length === 1) })),
        ...(input.maxNew ? ['fake topic', 'another topic'] : [])
          .filter((name) => !has(name) && !input.avoid?.includes(name))
          .slice(0, input.maxNew)
          .map((name) => ({ name, emoji: '🎲', words: all.slice(0, 5) })),
      ] }
    }
    if (input.sentence) return {
      translation: 'Fake translation ' + calls.length + '.',
      parts: (input.sentence.match(/\\p{Script=Han}{1,3}/gu) ?? []).map((text, n) => [text, 'fake part ' + n]),
      grammar: [
        { explanation: 'Fake grammar.', point: 'ba' },
        { pattern: 'fake + pattern', explanation: 'Fake grammar without a point.' },
      ],
      words: [{ word: input.sentence.slice(0, 2), meaning: 'Fake sense.' }],
    }
    if (input.kind) {
      const sentences = ['我喜欢学习。', '我去图书馆' + calls.length + '。']
      return { title: '假的故事', text: sentences.join('\\n'), ...helpFor(sentences, ['学习']) }
    }
    if (input.parts) return { aid: (input.not ? 'Another' : 'A') + ' fake picture of ' + input.char + '.' }
    if (input.char) return {
      meaning: 'Fake core meaning ' + calls.length + '.',
      words: ['图书馆', '学习', '学不存在', '行人', '银行'].filter((word) => word.includes(input.char)).map((word) => ({
        charText: word,
        pinyinToneNumbersText: { 学习: 'xue2xi2', 学不存在: 'xue2bu4cun2zai4' }[word] ?? 'x1',
        literal: 'fake parts of ' + word,
      })),
    }
    if (input.chars) return { aid: (input.not ? "Another" : "A") + " fake picture of " + input.word + "." }
    if (input.word) return {
      usage: 'Fake usage of ' + input.word + '.',
      ...(input.missing?.includes('main') && { main: [4, 2] }),
      similar: [
        { charText: '漂亮', pinyinToneNumbersText: 'piao4liang4', difference: 'Fake difference.' },
        { charText: '类似', pinyinToneNumbersText: 'lei4si4', difference: 'Not in the dictionary.' },
      ],
      example,
      measureWord: '个',
    }
    if (input[0]?.word) return {
      difference: 'Fake core difference.',
      words: input.map(({ word }) => ({ charText: word, use: 'Fake use of ' + word + '.', example })),
    }
    return input.map((text) => ({
      input: text,
      entries: [
        { charText: '例子', pinyinToneNumbersText: 'li4zi5', definitions: ['fake answer'], pos: 'noun', example },
        // as the real one does; 学不存在 stays without an answer
        ...(/^\\p{Script=Han}+$/u.test(text) && text !== '学不存在' && text !== '例子'
          ? [{ charText: text, pinyinToneNumbersText: [...text].map(() => 'ma1').join(''), definitions: ['fake meaning of ' + text], pos: 'noun', example }]
          : []),
      ],
    }))
  }
  window.fetch = async (input, init) => {
    if (!String(input.url ?? input).includes('api.deepseek.com')) return online(input, init)
    const { messages } = JSON.parse(init.body)
    calls.push(messages[1].content)
    await new Promise((resolve) => setTimeout(resolve, 200))
    // only drawings are sent as an image; the second one is unreadable
    const isDrawing = Array.isArray(messages[1].content)
    const content = JSON.stringify(isDrawing
      ? { c: calls.length === 2 ? '' : '银行很狠跟根限恨艮眼' }
      : answer(JSON.parse(messages[1].content)))
    return Response.json({ choices: [{ message: { content } }] })
  }
})()`
