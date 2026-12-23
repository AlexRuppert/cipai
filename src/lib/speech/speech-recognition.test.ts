import { describe, expect, it } from 'bun:test'

import { stripPunctuation } from '@/lib/dictionary/dictionary'

describe('stripPunctuation', () => {
  it('removes ASCII and Unicode punctuation from speech transcripts', () => {
    expect(stripPunctuation('你好，世界！')).toBe('你好世界')
    expect(stripPunctuation('「你好」；请问？')).toBe('你好请问')
    expect(stripPunctuation('Hello, world!')).toBe('Helloworld')
  })
})
