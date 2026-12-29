/** What the model reads at once. */
export interface SoundRequest {
  signs: string
  voice: string
  speed: number
}
/** At 24 kHz, with 16 bits: half the size of what the model returns. */
export type Sound = Int16Array<ArrayBuffer>

interface Source {
  make: (request: SoundRequest) => Promise<Sound>
  /** Those of earlier visits. */
  kept: {
    read: (key: string) => Promise<Sound | undefined>
    write: (key: string, sound: Sound) => void
  }
}

/** Some minutes of speech, about 10 MB. */
const MAX_IN_MEMORY = 60

export const keyOf = ({ signs, voice, speed }: SoundRequest) =>
  `${voice}/${speed}/${signs}`

interface Job {
  request: SoundRequest
  resolve: (sound: Sound | Promise<Sound>) => void
  reject: (error: unknown) => void
}

/**
 * Creates sounds one after the other and remembers them. What the user waits for comes first; what may
 * be needed soon is created while there is nothing else to do.
 */
export class Sounds {
  /** The least recently used first. */
  #known = new Map<string, Promise<Sound>>()
  #urgent: Job[] = []
  #early: SoundRequest[] = []
  #isBusy = false
  /** What the user waits for may still be found among the kept ones. */
  #lookups = new Set<Promise<unknown>>()
  #source: Source

  constructor(source: Source) {
    this.#source = source
  }

  get(request: SoundRequest): Promise<Sound> {
    const key = keyOf(request)
    const known = this.#known.get(key)
    if (known) {
      this.#remember(key, known)
      return known
    }
    const lookup = this.#source.kept.read(key)
    this.#lookups.add(lookup)
    const forget = () => this.#lookups.delete(lookup)
    lookup.then(forget, forget)
    const sound = lookup.then(
      (kept) =>
        kept ??
        new Promise<Sound>((resolve, reject) => {
          this.#urgent.push({ request, resolve, reject })
          void this.#work()
        }),
    )
    this.#remember(key, sound)
    // what failed may work the next time
    sound.catch(() => {
      if (this.#known.get(key) === sound) this.#known.delete(key)
    })
    return sound
  }

  /** In the order in which they are needed. Forgets what was wanted before and has not begun. */
  prepare(requests: SoundRequest[]) {
    this.#early = requests
    void this.#work()
  }

  /** Nobody waits for them any more, such as after a tap on another word. */
  forgetWaiting() {
    this.#early = []
    for (const { reject } of this.#urgent.splice(0))
      reject(new Error('No longer needed'))
  }

  #remember(key: string, sound: Promise<Sound>) {
    this.#known.delete(key)
    this.#known.set(key, sound)
    for (const old of this.#known.keys()) {
      if (this.#known.size <= MAX_IN_MEMORY) break
      this.#known.delete(old)
    }
  }

  async #work() {
    if (this.#isBusy) return
    this.#isBusy = true
    for (;;) {
      const job = this.#urgent.shift()
      if (job) {
        await this.#create(job.request).then(job.resolve, job.reject)
        continue
      }
      if (this.#lookups.size) {
        await Promise.allSettled(this.#lookups)
        // whoever asked for it reacts first
        await Promise.resolve()
        continue
      }
      const request = this.#early.shift()
      if (!request) break
      const key = keyOf(request)
      if (this.#known.has(key)) continue
      const sound = this.#source.kept
        .read(key)
        .then((kept) => kept ?? this.#create(request))
      this.#remember(key, sound)
      await sound.catch(() => {
        this.#known.delete(key)
        // the model does not run, and trying each of them would start it every time
        this.#early = []
      })
    }
    this.#isBusy = false
  }

  async #create(request: SoundRequest): Promise<Sound> {
    const sound = await this.#source.make(request)
    this.#source.kept.write(keyOf(request), sound)
    return sound
  }
}
