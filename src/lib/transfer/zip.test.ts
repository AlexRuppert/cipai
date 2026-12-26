import { describe, expect, test } from 'bun:test'
import { packZip, unpackZip } from './zip'

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer())
const fromBase64 = (text: string) => Uint8Array.fromBase64(text)

const FILES = [
  { name: 'words.json', text: JSON.stringify({ text: '骆驼'.repeat(500) }) },
  { name: 'empty.json', text: '' },
]

test('what is packed can be unpacked', async () => {
  const bytes = await bytesOf(await packZip(FILES))
  expect(bytes.length).toBeLessThan(1000)
  expect(await unpackZip(bytes)).toEqual(
    new Map(FILES.map(({ name, text }) => [name, text])),
  )
})

describe('files that were unpacked and packed again', () => {
  test.each([
    [
      'by tar of Windows, with the sizes after the content',
      'UEsDBBQAAAAAAEaImV0AAAAAAAAAAAAAAAAHACAAZm9sZGVyL3V4CwABBAAAAAAEAAAAAFVUDQAHhJMua4STLmuEky5rUEsDBBQACAAIAEaImV0AAAAAAAAAAAAAAAAQACAAZm9sZGVyL3RpbnkuanNvbnV4CwABBAAAAAAEAAAAAFVUDQAHhJMua4STLmuEky5rqwAAUEsHCIMW3IwDAAAAAQAAAFBLAwQUAAgACABGiJldAAAAAAAAAAAAAAAAEQAgAGZvbGRlci93b3Jkcy5qc29udXgLAAEEAAAAAAQAAAAAVVQNAAeEky5rhJMua4STLmurVipJrShRslJ6uart5co9SrUAUEsHCLpKxSETAAAAEQAAAFBLAQIUAxQAAAAAAEaImV0AAAAAAAAAAAAAAAAHABgAAAAAAAAAAAD/QQAAAABmb2xkZXIvdXgLAAEEAAAAAAQAAAAAVVQFAAGEky5rUEsBAhQDFAAIAAgARoiZXYMW3IwDAAAAAQAAABAAGAAAAAAAAAAAALaBRQAAAGZvbGRlci90aW55Lmpzb251eAsAAQQAAAAABAAAAABVVAUAAYSTLmtQSwECFAMUAAgACABGiJldukrFIRMAAAARAAAAEQAYAAAAAAAAAAAAtoGmAAAAZm9sZGVyL3dvcmRzLmpzb251eAsAAQQAAAAABAAAAABVVAUAAYSTLmtQSwUGAAAAAAMAAwD6AAAAGAEAAAAA',
    ],
    [
      'by PowerShell, with backslashes',
      'UEsDBBQAAAAIAEaImV2DFtyMAwAAAAEAAAAQAAAAZm9sZGVyXHRpbnkuanNvbqsAAFBLAwQUAAAACABGiJldukrFIRMAAAARAAAAEQAAAGZvbGRlclx3b3Jkcy5qc29uq1YqSa0oUbJSermq7eXKPUq1AFBLAQIUABQAAAAIAEaImV2DFtyMAwAAAAEAAAAQAAAAAAAAAAAAAAAAAAAAAABmb2xkZXJcdGlueS5qc29uUEsBAhQAFAAAAAgARoiZXbpKxSETAAAAEQAAABEAAAAAAAAAAAAAAAAAMQAAAGZvbGRlclx3b3Jkcy5qc29uUEsFBgAAAAACAAIAfQAAAHMAAAAAAA==',
    ],
  ])('%s', async (_, text) => {
    expect(await unpackZip(fromBase64(text))).toEqual(
      new Map([
        ['tiny.json', 'x'],
        ['words.json', '{"text":"骆驼"}'],
      ]),
    )
  })
})

test('a damaged file does not hide the others', async () => {
  const bytes = await bytesOf(await packZip(FILES))
  bytes[45]! ^= 0xff
  const files = await unpackZip(bytes)
  expect(files?.get('words.json')).toBeNull()
  expect(files?.get('empty.json')).toBe('')
})

test('something else or a cut off file is no ZIP', async () => {
  const bytes = await bytesOf(await packZip(FILES))
  expect(await unpackZip(bytes.slice(0, -30))).toBeUndefined()
  expect(await unpackZip(new TextEncoder().encode('{}'))).toBeUndefined()
  expect(await unpackZip(new Uint8Array(100))).toBeUndefined()
})
