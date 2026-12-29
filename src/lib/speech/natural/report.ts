// Tells the development server what happens on a phone, where nobody sees a console. The server writes it
// to node_modules/.cache/voices/log.txt. The deployed app reports nothing.
export function report(event: string, data: unknown = {}) {
  if (!import.meta.env.DEV) return
  const line = JSON.stringify({
    event,
    at: Math.round(performance.now()),
    data,
  })
  // `keepalive` sends it even if the page ends right after
  void fetch('/dev/log', {
    method: 'POST',
    body: line.slice(0, 20_000),
    keepalive: true,
  }).catch(() => {})
}

/** An event of a script that did not load has no message, only a type. */
export function describe(error: unknown): string {
  if (error instanceof Error)
    return `${error.name}: ${error.message}\n${error.stack ?? ''}`
  if (typeof ErrorEvent !== 'undefined' && error instanceof ErrorEvent)
    return `${error.message || `no message (${error.type})`} at ${error.filename}:${error.lineno}:${error.colno}`
  return error instanceof Event ? `event ${error.type}` : String(error)
}

/** Everything that goes wrong in this page or worker without being caught. */
export function reportErrors(place: string) {
  self.addEventListener('error', (event) =>
    report(`${place}: error`, describe(event)),
  )
  self.addEventListener('unhandledrejection', ({ reason }) =>
    report(`${place}: rejection`, describe(reason)),
  )
  self.addEventListener('securitypolicyviolation', (event) =>
    report(`${place}: blocked`, {
      url: event.blockedURI,
      rule: event.violatedDirective,
    }),
  )
}
