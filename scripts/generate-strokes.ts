// Packs the stroke order data for the production image, with its license.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  PACKED_STROKES,
  packStrokes,
} from '@/server/api/dictionary/strokes/strokes.service'

const directory = dirname(PACKED_STROKES)
rmSync(directory, { recursive: true, force: true })
mkdirSync(directory, { recursive: true })
const count = packStrokes(PACKED_STROKES)
copyFileSync(
  'node_modules/hanzi-writer-data/ARPHICPL.TXT',
  join(directory, 'ARPHICPL.TXT'),
)
console.log(`Packed the strokes of ${count} characters into ${PACKED_STROKES}`)
