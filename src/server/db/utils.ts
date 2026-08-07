export type DbErrorCode = 'CONSTRAINT' | 'OTHER'
export function getDbErrorCode(error: any): DbErrorCode {
  if (error?.cause?.code?.includes('SQLITE_CONSTRAINT')) {
    return 'CONSTRAINT'
  }
  return 'OTHER'
}

export const omitColumns = { id: false } as const
