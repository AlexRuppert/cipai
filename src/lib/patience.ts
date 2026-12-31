/** A weak connection, such as on a train, counts as none after this. */
const PATIENCE_MS = 6000

/** Undefined if it takes too long. What was started goes on. */
export async function patiently<T>(
  promise: Promise<T>,
  patience = PATIENCE_MS,
): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const tooLong = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), patience)
  })
  try {
    return await Promise.race([promise, tooLong])
  } finally {
    clearTimeout(timer)
  }
}
