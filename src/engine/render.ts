import { renderPdf } from './pdf.ts'
import { buildScene, type Scene, type SceneOptions } from './scene.ts'
import { renderSvg } from './svg.ts'

export type PosterResult = { scene: Scene; svg: string; pdf: Uint8Array }

/** Everything at once, for scripts and tests. The editor makes the PDF on request. */
export async function renderPoster(
  options: SceneOptions & { textFont: Uint8Array },
): Promise<PosterResult> {
  const scene = buildScene(options)
  return { scene, svg: renderSvg(scene), pdf: await renderPdf(scene, options.textFont) }
}
