export interface EnvReport {
  errors: string[]
  warnings: string[]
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
