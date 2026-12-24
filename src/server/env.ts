export interface EnvReport {
  errors: string[]
  warnings: string[]
}

/**
 * Where the login may be used from. They are compared as text, so without a slash at the
 * end. Vite serves the UI with https and, with `--host`, also to the home network.
 */
export function trustedOrigins(
  env: Record<string, string | undefined>,
): string[] {
  const own = new URL(env.BETTER_AUTH_URL || 'https://cipai.fly.dev').origin
  if (env.NODE_ENV === 'production') return [own]
  const hosts = ['localhost', '127.0.0.1', '192.168.*.*', '10.*.*.*']
  return [
    own,
    ...hosts.flatMap((host) => [`https://${host}:5173`, `http://${host}:5173`]),
  ]
}

export function checkEnv(env: Record<string, string | undefined>): EnvReport {
  const errors: string[] = []
  const warnings: string[] = []

  const port = Number(env.PORT)
  if (!env.PORT || !Number.isInteger(port) || port < 0 || port > 65535) {
    errors.push(`PORT must be a port number, got "${env.PORT ?? ''}".`)
  }
  // Better Auth accepts either name.
  if (!env.BETTER_AUTH_SECRET && !env.AUTH_SECRET) {
    warnings.push('BETTER_AUTH_SECRET is not set.')
  }
  if (!env.DB && env.DB_FILE_NAME) {
    warnings.push(
      'DB_FILE_NAME is ignored. Set DB instead; using ./db/sqlite/db.sqlite.',
    )
  }
  return { errors, warnings }
}
