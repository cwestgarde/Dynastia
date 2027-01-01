import { loadFaces, loadTextFont } from '../engine/fonts.ts'
import type { Graph } from '../engine/model.ts'
import { renderPdf } from '../engine/pdf.ts'
import { buildScene, type Scene, type SceneOptions } from '../engine/scene.ts'
import { renderSvg } from '../engine/svg.ts'
import { facesFor, LETTERING, THEMES } from '../engine/themes.ts'
import { FACES, type FaceId } from '../engine/type.ts'

/** The press: lays out and draws posters away from the page, so typing never stutters. */

export type PosterSettings = Omit<SceneOptions, 'graph' | 'fonts'>

export type Proof = Omit<Scene, 'commands'> & { svg: string }

export type PressRequest =
  | { type: 'family'; graph: Graph | null }
  | { type: 'proof'; id: number; settings: PosterSettings; reveal: boolean }
  | { type: 'pdf'; id: number; settings: PosterSettings }
  | { type: 'warm' }

export type PressReply =
  | { type: 'proof'; id: number; proof: Proof }
  | { type: 'pdf'; id: number; bytes: Uint8Array<ArrayBuffer> }
  | { type: 'failed'; id: number }

const scope = self as unknown as {
  postMessage: (message: PressReply, transfer?: Transferable[]) => void
  onmessage: ((event: MessageEvent<PressRequest>) => void) | null
}

let graph: Graph | null = null

async function compose(settings: PosterSettings): Promise<Scene> {
  if (!graph) throw new Error('No family is open')
  const fonts = await loadFaces(facesFor(THEMES[settings.theme ?? 'botanical'], settings.lettering ?? 'original'))
  return buildScene({ ...settings, graph, fonts })
}

scope.onmessage = async ({ data }) => {
  if (data.type === 'family') {
    graph = data.graph
    return
  }
  if (data.type === 'warm') {
    // Fetch the remaining lettering quietly, so the studio keeps working offline.
    const faces = new Set<FaceId>(Object.values(LETTERING).flatMap((l) => (l.type ? Object.values(l.type).map((s) => s.face) : [])))
    for (const face of Object.keys(FACES) as FaceId[]) faces.add(face)
    await loadFaces([...faces]).catch(() => undefined)
    return
  }
  try {
    const scene = await compose(data.settings)
    if (data.type === 'proof') {
      const { commands: _commands, ...rest } = scene
      scope.postMessage({ type: 'proof', id: data.id, proof: { ...rest, svg: renderSvg(scene, { reveal: data.reveal }) } })
    } else {
      const bytes = new Uint8Array(await renderPdf(scene, await loadTextFont()))
      scope.postMessage({ type: 'pdf', id: data.id, bytes }, [bytes.buffer])
    }
  } catch {
    // Nothing about the family is logged or passed on.
    scope.postMessage({ type: 'failed', id: data.id })
  }
}
