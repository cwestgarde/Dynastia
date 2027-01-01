import { Ink, lerp } from '../geometry.ts'
import { shareSpace, type TreeNode } from '../tree.ts'
import { ground, type Canvas } from './context.ts'

const SIZES: Record<number, readonly number[]> = {
  1: [46],
  2: [42, 34],
  3: [40, 29, 26],
  4: [40, 29, 24.5, 22],
  5: [38, 27, 22.5, 20, 18.5],
}

/**
 * Each couple is joined by a half-circle. Its diameter is the distance between
 * them, so the geometry is set by the family itself rather than by decoration.
 */
export function contemporary(c: Canvas): void {
  const { sheet, tree, colours, unit: u } = c
  const W = c.width
  const H = c.height
  const G = tree.generations
  ground(c)

  const margin = 104 * u
  const top = margin - 6 * u
  const bottom = H - margin - 22 * u
  const sizes = SIZES[G] ?? SIZES[5]!
  const spans = shareSpace(tree.root, G)
  const y = (node: TreeNode): number => lerp(top, bottom, spans.get(node.path)!.mid)

  const shown: TreeNode[] = []
  const visit = (node: TreeNode): void => {
    shown.push(node)
    if (node.known && node.parents?.some((p) => p.known)) node.parents.forEach(visit)
  }
  visit(tree.root)
  const radius = (node: TreeNode): number => {
    const [a, b] = node.parents!
    return Math.abs(y(b) - y(a)) / 2
  }
  const joins = shown.filter((n) => n.parents && shown.includes(n.parents[0]))

  // --- Columns: widest half-circle plus room for the names before it ------
  const deepest = Math.max(...shown.map((n) => n.generation))
  const reach = Array.from({ length: deepest + 1 }, (_, k) =>
    Math.max(0, ...joins.filter((n) => n.generation === k).map(radius)),
  )
  const arcs = reach.reduce((a, b) => a + b, 0)
  const rooms = deepest + 1
  const available = W - 2 * margin - arcs
  const share = [1.18, 1, 0.94, 0.92, 1.02].slice(0, rooms)
  const shareSum = share.reduce((a, b) => a + b, 0)
  const columns: number[] = []
  const rights: number[] = []
  let x = margin
  for (let k = 0; k <= deepest; k += 1) {
    columns.push(x)
    const room = (available * share[k]!) / shareSum
    rights.push(x + room)
    x += room + reach[k]!
  }

  // --- Half-circles -------------------------------------------------------
  for (const node of joins) {
    const k = node.generation
    sheet.step = k + 1
    const r = radius(node)
    const mid = (y(node.parents![0]) + y(node.parents![1])) / 2
    const flat = columns[k + 1]! - 16 * u
    const half = (rr: number): Ink => new Ink().arc(flat, mid, rr, Math.PI * 1.5, Math.PI * 0.5)
    sheet.path(half(r).close(), { fill: colours.tints[Math.min(k, colours.tints.length - 1)]! })
    if (k === 0) sheet.path(half(r * 0.5).close(), { fill: colours.accent })
    sheet.path(half(r), { stroke: colours.line, width: 1.3 * u })
  }
  const dots = new Ink()
  const open = new Ink()
  for (const node of shown) {
    if (node.generation === 0) continue
    const px = columns[node.generation]! - 16 * u
    if (node.known) dots.circle(px, y(node), 3.6 * u)
    else open.circle(px, y(node), 3.6 * u)
  }
  sheet.path(open, { fill: colours.paper, stroke: colours.line, width: 1.2 * u })
  sheet.path(dots, { fill: colours.line })

  // --- Names ----------------------------------------------------------------
  for (const node of shown) {
    if (!node.known) continue
    const k = node.generation
    const span = spans.get(node.path)!
    const joined = joins.includes(node)
    // An arc curves away above and below its tip, so names keep to its waist.
    const room = rights[k]! - columns[k]! - (joined ? 14 * u : 0)
    const height = Math.min((span.to - span.from) * (bottom - top) - 10 * u, 130 * u)
    const style = c.labelStyle(sizes[k] ?? 16, k === 0 ? 17 : 12.6, { focal: k === 0, prefer: k >= 3 ? 'line' : 'stack' })
    c.person(node, style, columns[k]!, y(node), room, height, 'start')
  }

  // --- Title ------------------------------------------------------------------
  sheet.step = 0
  const heading = sheet.heading(c.title, c.style(c.type.title, 66 * u, colours.ink), W * 0.3, 2)
  const ty = margin + 34 * u
  heading.lines.forEach((line, i) => {
    sheet.text(line, heading.style, margin - heading.style.size * 0.05, ty + i * heading.style.size * 1.06, 'start')
  })
  sheet.path(new Ink().rect(margin, H - margin - 42 * u, 46 * u, 2.4 * u), { fill: colours.accent })
  if (c.dedication) {
    const style = c.style(c.type.note, 19 * u, colours.soft)
    const note = sheet.heading(c.dedication, style, W * 0.27, 2)
    const lead = note.style.size * 1.36
    note.lines.forEach((line, i) => sheet.text(line, note.style, margin, H - margin - 6 * u + i * lead - (note.lines.length > 1 ? 4 * u : 0), 'start'))
  }
}
