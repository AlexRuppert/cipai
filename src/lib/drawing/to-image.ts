import { fit, visible, type Stroke } from './strokes'

/** DeepSeek bills every size the same. Characters were read well with this one. */
const SIZE = 256
const LINE_WIDTH = 9

/** Black on white in any theme, as an address that contains the image. */
export function toImage(strokes: readonly Stroke[]): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context)
    throw new Error('The drawing could not be turned into an image.')
  context.fillStyle = 'white'
  context.fillRect(0, 0, SIZE, SIZE)
  context.lineWidth = LINE_WIDTH
  context.lineCap = context.lineJoin = 'round'
  for (const stroke of fit(strokes, SIZE)) {
    context.beginPath()
    for (const { x, y } of visible(stroke)) context.lineTo(x, y)
    context.stroke()
  }
  return canvas.toDataURL('image/png')
}
