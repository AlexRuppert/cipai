export type DbErrorCode = 'CONSTRAINT' | 'OTHER'

export function getDbErrorCode(error: unknown): DbErrorCode {
  if (
    typeof error === 'object' &&
    error !== null &&
    'cause' in error &&
    typeof error.cause === 'object' &&
    error.cause !== null &&
    'code' in error.cause &&
    typeof error.cause.code === 'string' &&
    error.cause.code.includes('SQLITE_CONSTRAINT')
  ) {
    return 'CONSTRAINT'
  }

  return 'OTHER'
}
