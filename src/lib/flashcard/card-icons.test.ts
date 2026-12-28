import { expect, test } from 'bun:test'
import { CARD_ICONS } from './card-icons'

type Node = [tag: string, attributes: Record<string, string>]

/** One path for all shapes of a Lucide icon. */
function toPath(nodes: Node[]): string {
  return nodes
    .map(([tag, a]) => {
      const n = (name: string) => Number(a[name] ?? 0)
      if (tag === 'path')
        // a small m would start from the end of the shape before
        return a.d!.replace(
          /^m\s*(-?[\d.]+)[\s,]*(-?[\d.]+)\s*(?=([-\d.])?)/,
          (_, x, y, next) => `M${x} ${y}${next ? 'l' : ''}`,
        )
      if (tag === 'line') return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`
      if (tag === 'circle') {
        const r = n('r')
        return `M${n('cx') - r} ${n('cy')}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
      }
      if (tag === 'rect') {
        const r = n('rx')
        const [w, h] = [n('width') - 2 * r, n('height') - 2 * r]
        const corner = (x: number, y: number) => `a${r} ${r} 0 0 1 ${x} ${y}`
        return `M${n('x') + r} ${n('y')}h${w}${corner(r, r)}v${h}${corner(-r, r)}h${-w}${corner(-r, -r)}v${-h}${corner(r, -r)}z`
      }
      throw new Error(`Add the shape ${tag}.`)
    })
    .join('')
}

test.each(Object.entries(CARD_ICONS))(
  '%s is drawn as in Lucide',
  async (name, path) => {
    const file = `node_modules/@lucide/svelte/dist/icons/${name}.svelte`
    const [, data] = (await Bun.file(file).text()).match(
      /__iconData = (\{.*\});/,
    )!
    const { node } = JSON.parse(data!) as { node: Node[] }
    expect<string>(path).toBe(toPath(node))
  },
)
