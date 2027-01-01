// The files of the natural voice: loaded once from the internet and kept in Cache Storage. Also used by the
// worker, so nothing here may need the page.
import {
  CACHE_NAME,
  CACHE_PREFIX,
  MODEL_PARTS,
  RETRY_MS,
  TOKENIZER,
  type FilePart,
} from './model'
import { styleOf, type ENGLISH_VOICE, type NaturalVoice } from './voices'

const ATTEMPTS = 3

/** Under its own address, because all parts of the model have the same one. */
const keyOf = ({ url, range }: FilePart) =>
  range ? `${url}?from=${range.from}` : url

const openCache = () => caches.open(CACHE_NAME)

/** What a voice needs before it can speak. */
export const partsFor = (voice: NaturalVoice): FilePart[] => [
  ...MODEL_PARTS,
  TOKENIZER,
  styleOf(voice),
]
const sizeOf = (parts: FilePart[]) =>
  parts.reduce((sum, { size }) => sum + size, 0)

export interface KeptFiles {
  /** In bytes. */
  done: number
  total: number
}

async function findMissing(parts: FilePart[]) {
  // opening it would create it
  if (!(await caches.has(CACHE_NAME))) return parts
  const kept = new Set((await (await openCache()).keys()).map(({ url }) => url))
  return parts.filter((part) => !kept.has(keyOf(part)))
}

export async function checkFiles(voice: NaturalVoice): Promise<KeptFiles> {
  const parts = partsFor(voice)
  const total = sizeOf(parts)
  return { done: total - sizeOf(await findMissing(parts)), total }
}

/** The file is not the expected one, so trying again would not help. */
export class WrongFile extends Error {}

const toHex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')

async function fetchPart(
  { url, range, size, sha256 }: FilePart,
  onBytes: (count: number) => void,
  signal?: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(url, {
    signal,
    ...(range && {
      headers: { Range: `bytes=${range.from}-${range.to - 1}` },
    }),
  })
  if (response.status !== (range ? 206 : 200) || !response.body) {
    void response.body?.cancel()
    const answer = `The server answered ${response.status}`
    // all of it instead of a part, or nothing at this address
    if (response.ok || response.status === 404) throw new WrongFile(answer)
    throw new Error(answer)
  }
  const bytes = new Uint8Array(size)
  let done = 0
  for (const reader = response.body.getReader(); ;) {
    const { value } = await reader.read()
    if (!value) break
    if (done + value.length > size) {
      void reader.cancel()
      throw new WrongFile('The file is larger than expected')
    }
    bytes.set(value, done)
    done += value.length
    onBytes(value.length)
  }
  if (done < size) throw new Error('The connection ended early')
  if (toHex(await crypto.subtle.digest('SHA-256', bytes)) !== sha256)
    throw new WrongFile('The file is not the expected one')
  return bytes
}

/** Tries again after a short break in the connection. */
async function fetchPatiently(
  part: FilePart,
  onBytes: (count: number) => void,
  signal?: AbortSignal,
) {
  for (let attempt = 1; ; attempt++) {
    let loaded = 0
    try {
      return await fetchPart(
        part,
        (count) => {
          loaded += count
          onBytes(count)
        },
        signal,
      )
    } catch (error) {
      onBytes(-loaded)
      if (attempt === ATTEMPTS || signal?.aborted || error instanceof WrongFile)
        throw error
      await new Promise((resolve) => setTimeout(resolve, attempt * RETRY_MS))
    }
  }
}

/** Loads what is missing. After an error or `signal`, calling it again goes on where it stopped. */
export async function downloadFiles(
  voice: NaturalVoice,
  onProgress: (files: KeptFiles) => void,
  signal: AbortSignal,
) {
  const parts = partsFor(voice)
  const missing = await findMissing(parts)
  const total = sizeOf(parts)
  let done = total - sizeOf(missing)
  onProgress({ done, total })
  const cache = await openCache()
  for (const part of missing) {
    const bytes = await fetchPatiently(
      part,
      (count) => onProgress({ done: (done += count), total }),
      signal,
    )
    signal.throwIfAborted()
    await cache.put(keyOf(part), new Response(bytes))
  }
}

/** From the cache, or if it is not there, from the internet and then into the cache. */
async function readPart(part: FilePart): Promise<Uint8Array<ArrayBuffer>> {
  const cache = await openCache()
  const kept = await cache.match(keyOf(part))
  if (kept) return new Uint8Array(await kept.arrayBuffer())
  const bytes = await fetchPatiently(part, () => {})
  await cache.put(keyOf(part), new Response(bytes))
  return bytes
}

/** Fails if a part is missing: nobody may load that much without being asked. */
export async function readModel(): Promise<Uint8Array<ArrayBuffer>> {
  const cache = await openCache()
  const model = new Uint8Array(sizeOf(MODEL_PARTS))
  for (const part of MODEL_PARTS) {
    const kept = await cache.match(keyOf(part))
    const bytes = kept && new Uint8Array(await kept.arrayBuffer())
    if (bytes?.length !== part.size) throw new Error('The model is incomplete')
    model.set(bytes, part.range!.from)
  }
  return model
}

/** The number of each sign that the model reads. */
export async function readVocabulary(): Promise<Record<string, number>> {
  const text = new TextDecoder().decode(await readPart(TOKENIZER))
  return JSON.parse(text).model.vocab
}

export const readStyle = async (voice: NaturalVoice | typeof ENGLISH_VOICE) =>
  new Float32Array((await readPart(styleOf(voice))).buffer)

/**
 * The program that runs the model, from our own server. Kept with the model, because browsers forget
 * other large files. Its address changes with its content.
 */
export async function readRuntime(url: string): Promise<ArrayBuffer> {
  const cache = await openCache()
  const kept = await cache.match(url)
  if (kept) return kept.arrayBuffer()
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  const bytes = await response.arrayBuffer()
  const { origin } = new URL(url)
  for (const old of await cache.keys())
    if (old.url.startsWith(origin)) await cache.delete(old)
  await cache.put(url, new Response(bytes))
  return bytes
}

/** Those that can read without a connection, if the model is there. */
export async function findVoices(voices: NaturalVoice[]) {
  const missing = new Set(
    (await findMissing(voices.map(styleOf))).map(({ url }) => url),
  )
  return voices.filter((voice) => !missing.has(styleOf(voice).url))
}

export const deleteFiles = () => caches.delete(CACHE_NAME)

/** Of another revision of the model. */
export async function deleteOldFiles() {
  for (const name of await caches.keys())
    if (name.startsWith(CACHE_PREFIX) && !name.startsWith(CACHE_NAME))
      await caches.delete(name)
}
