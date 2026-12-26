// The part of the ZIP format that backups need, so that every system can unpack them.
// See https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT

type Bytes = Uint8Array<ArrayBuffer>

const LOCAL_FILE = 0x04034b50
const DIRECTORY_ENTRY = 0x02014b50
const DIRECTORY_END = 0x06054b50
const LOCAL_FILE_SIZE = 30
const DIRECTORY_ENTRY_SIZE = 46
const DIRECTORY_END_SIZE = 22
const MAX_COMMENT_SIZE = 0xffff
const VERSION = 20
const UTF8_NAMES = 0x0800
const STORED = 0
const DEFLATED = 8

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte
  for (let bit = 0; bit < 8; bit++)
    value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1
  return value
})

function checksum(bytes: Bytes): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff]!
  return (crc ^ 0xffffffff) >>> 0
}

const through = async (
  bytes: Bytes,
  stream: CompressionStream | DecompressionStream,
): Promise<Bytes> =>
  new Uint8Array(
    await new Response(
      new Blob([bytes]).stream().pipeThrough(stream),
    ).arrayBuffer(),
  )

/** Two numbers of 16 bits; ZIP counts years from 1980 and seconds in steps of two. */
const dosTime = (at: Date): [number, number] => [
  (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1),
  ((at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate(),
]

/** Little-endian fields, each with its size in bytes. */
function record(...fields: [size: 2 | 4, value: number][]): Bytes {
  const bytes = new Uint8Array(fields.reduce((sum, [size]) => sum + size, 0))
  const view = new DataView(bytes.buffer)
  let offset = 0
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(offset, value, true)
    else view.setUint32(offset, value, true)
    offset += size
  }
  return bytes
}

export async function packZip(
  files: { name: string; text: string }[],
  now = new Date(),
): Promise<Blob> {
  const encoder = new TextEncoder()
  const [time, date] = dosTime(now)
  const contents: Bytes[] = []
  const directory: Bytes[] = []
  const sizeOf = (parts: Bytes[]) =>
    parts.reduce((sum, { length }) => sum + length, 0)

  for (const file of files) {
    const name = encoder.encode(file.name)
    const bytes = encoder.encode(file.text)
    const packed = await through(bytes, new CompressionStream('deflate-raw'))
    const offset = sizeOf(contents)
    const description: [2 | 4, number][] = [
      [2, VERSION],
      [2, UTF8_NAMES],
      [2, DEFLATED],
      [2, time],
      [2, date],
      [4, checksum(bytes)],
      [4, packed.length],
      [4, bytes.length],
      [2, name.length],
      [2, 0], // no extra field
    ]
    contents.push(record([4, LOCAL_FILE], ...description), name, packed)
    directory.push(
      record(
        [4, DIRECTORY_ENTRY],
        [2, VERSION],
        ...description,
        [2, 0], // no comment
        [2, 0], // on the first disk
        [2, 0],
        [4, 0],
        [4, offset],
      ),
      name,
    )
  }
  const end = record(
    [4, DIRECTORY_END],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, sizeOf(directory)],
    [4, sizeOf(contents)],
    [2, 0],
  )
  return new Blob([...contents, ...directory, end], { type: 'application/zip' })
}

function findDirectoryEnd(view: DataView): number {
  const last = view.byteLength - DIRECTORY_END_SIZE
  for (let at = last; at >= Math.max(0, last - MAX_COMMENT_SIZE); at--)
    if (view.getUint32(at, true) === DIRECTORY_END) return at
  return -1
}

async function readFile(
  bytes: Bytes,
  view: DataView,
  entry: number,
): Promise<string | null> {
  try {
    const method = view.getUint16(entry + 10, true)
    const crc = view.getUint32(entry + 16, true)
    const size = view.getUint32(entry + 20, true)
    const local = view.getUint32(entry + 42, true)
    if (view.getUint32(local, true) !== LOCAL_FILE) return null
    const start =
      local +
      LOCAL_FILE_SIZE +
      view.getUint16(local + 26, true) +
      view.getUint16(local + 28, true)
    const packed = bytes.slice(start, start + size)
    if (method !== STORED && method !== DEFLATED) return null
    const content =
      method === STORED
        ? packed
        : await through(packed, new DecompressionStream('deflate-raw'))
    return checksum(content) === crc ? new TextDecoder().decode(content) : null
  } catch {
    return null
  }
}

/**
 * The text files by their name without folders, as a file may have been unpacked and packed
 * again. Null for a damaged one. Undefined if this is no ZIP file, or cut off.
 */
export async function unpackZip(
  bytes: Bytes,
): Promise<Map<string, string | null> | undefined> {
  if (bytes.length < DIRECTORY_END_SIZE) return undefined
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const end = findDirectoryEnd(view)
  if (end < 0) return undefined

  const files = new Map<string, string | null>()
  const count = view.getUint16(end + 10, true)
  let entry = view.getUint32(end + 16, true)
  for (let index = 0; index < count; index++) {
    if (
      entry + DIRECTORY_ENTRY_SIZE > bytes.length ||
      view.getUint32(entry, true) !== DIRECTORY_ENTRY
    )
      break
    const nameEnd =
      entry + DIRECTORY_ENTRY_SIZE + view.getUint16(entry + 28, true)
    const path = new TextDecoder().decode(
      bytes.subarray(entry + DIRECTORY_ENTRY_SIZE, nameEnd),
    )
    const name = path.split(/[\\/]/).at(-1)!
    // macOS adds a folder with files of the same names
    if (name && !path.startsWith('__MACOSX'))
      files.set(name, await readFile(bytes, view, entry))
    entry =
      nameEnd +
      view.getUint16(entry + 30, true) +
      view.getUint16(entry + 32, true)
  }
  return files
}
