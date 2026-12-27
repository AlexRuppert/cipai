import type { Attachment } from 'svelte/attachments'

/** Less is a tap by a finger that is not quite still. */
const MIN_DISTANCE = 8

export interface Point {
  x: number
  y: number
}

interface Handlers {
  /** Whether it can be dragged now. */
  canDrag: () => boolean
  onMove: (point: Point) => void
  /** Null if it was interrupted, such as by a call. */
  onEnd: (point: Point | null) => void
}

/**
 * Makes an element draggable with a finger or the mouse; a tap still clicks it. The element stays where it
 * is, so the caller shows what is dragged. Needs the class `touch-none`, or the browser scrolls instead.
 */
export const draggable =
  ({ canDrag, onMove, onEnd }: Handlers): Attachment<HTMLElement> =>
  (element) => {
    let start: (Point & { id: number }) | null = null
    let isDragging = false
    let wasDragged = false
    const pointOf = ({ clientX: x, clientY: y }: PointerEvent) => ({ x, y })

    function down(event: PointerEvent) {
      wasDragged = false
      if (start || !event.isPrimary || event.button !== 0 || !canDrag()) return
      start = { ...pointOf(event), id: event.pointerId }
    }
    function move(event: PointerEvent) {
      if (event.pointerId !== start?.id) return
      const { x, y } = pointOf(event)
      if (!isDragging) {
        if (Math.hypot(x - start.x, y - start.y) < MIN_DISTANCE) return
        isDragging = true
        // so that the events still come here when the finger is elsewhere
        element.setPointerCapture(start.id)
      }
      onMove({ x, y })
    }
    function end(event: PointerEvent) {
      if (event.pointerId !== start?.id) return
      start = null
      if (!isDragging) return
      isDragging = false
      wasDragged = true
      onEnd(event.type === 'pointerup' ? pointOf(event) : null)
    }
    /** The click that follows dragging is no tap. Those of the keyboard have no detail. */
    function click(event: MouseEvent) {
      if (wasDragged && event.detail) event.stopImmediatePropagation()
      wasDragged = false
    }

    element.addEventListener('pointerdown', down)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', end)
    element.addEventListener('pointercancel', end)
    element.addEventListener('click', click, { capture: true })
    return () => {
      element.removeEventListener('pointerdown', down)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', end)
      element.removeEventListener('pointercancel', end)
      element.removeEventListener('click', click, { capture: true })
      if (isDragging) onEnd(null)
    }
  }
