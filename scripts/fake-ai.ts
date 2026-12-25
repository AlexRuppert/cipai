/**
 * For `bun run ui --ai`: runs in the page before the app. Sets a key and answers every request
 * to the AI itself, so that trying a screen costs no tokens. `calls` lists what was asked.
 */
export const FAKE_AI = `(() => {
  localStorage.setItem('cipai.settings.v1', JSON.stringify({ llmApiKey: 'fake' }))
  const online = window.fetch
  window.calls = []
  const example = { sentence: '这是例子。', pinyinToneNumbersText: 'zhe4 shi4 li4zi5.', translation: 'Fake example.' }
  const answer = (input) => {
    if (input.kind) return { title: '假的故事', text: '我喜欢学习。\\n我去图书馆' + calls.length + '。' }
    if (input.parts) return { aid: (input.not ? 'Another' : 'A') + ' fake picture of ' + input.char + '.' }
    if (input.chars) return { aid: (input.not ? "Another" : "A") + " fake picture of " + input.word + "." }
    if (input.word) return {
      usage: 'Fake usage of ' + input.word + '.',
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
      entries: [{ charText: '例子', pinyinToneNumbersText: 'li4zi5', definitions: ['fake answer'], pos: 'noun', example }],
    }))
  }
  window.fetch = async (input, init) => {
    if (!String(input.url ?? input).includes('api.deepseek.com')) return online(input, init)
    const { messages } = JSON.parse(init.body)
    calls.push(messages[1].content)
    await new Promise((resolve) => setTimeout(resolve, 200))
    const content = JSON.stringify(answer(JSON.parse(messages[1].content)))
    return Response.json({ choices: [{ message: { content } }] })
  }
})()`
