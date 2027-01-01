import type { Scene } from './scene.ts'
import type { SceneCommand } from './sheet.ts'

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const width = (value: number): string => (Math.round(value * 100) / 100).toString()

function renderCommand(command: SceneCommand): string {
  if (command.type === 'text') return `<path d="${command.ink.toSvg()}" fill="${command.fill}"/>`
  const fill = command.fill ?? 'none'
  const stroke = command.stroke
    ? ` stroke="${command.stroke}" stroke-width="${width(command.strokeWidth ?? 1)}"`
    : ''
  return `<path d="${command.ink.toSvg()}" fill="${fill}"${stroke}/>`
}

/** Runs inside the image, so it also works when the SVG is shown with <img>. */
const GROWTH = `<style>@keyframes grow{from{opacity:0}to{opacity:1}}g{animation:grow .9s cubic-bezier(.3,.1,.3,1) both}@media(prefers-reduced-motion:reduce){g{animation:none}}</style>`

export function renderSvg(scene: Scene, options: { reveal?: boolean } = {}): string {
  const parts: string[] = []
  let step = -1
  for (const command of scene.commands) {
    if (options.reveal && command.step !== step) {
      if (step >= 0) parts.push('</g>')
      step = command.step
      parts.push(`<g style="animation-delay:${(step * 0.34).toFixed(2)}s">`)
    }
    parts.push(renderCommand(command))
  }
  if (options.reveal && step >= 0) parts.push('</g>')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width} ${scene.height}" width="${scene.width}" height="${scene.height}" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${escapeXml(scene.title)}">${options.reveal ? GROWTH : ''}${parts.join('')}</svg>`
}
