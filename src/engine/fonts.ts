import type { Font } from '@cantoo/fontkit'
import { FACES, FALLBACK_FACE, parseFont, type FaceId, type FontLibrary } from './type.ts'

const bytes = new Map<FaceId, Promise<Uint8Array>>()
const parsed = new Map<FaceId, Font>()

function fetchFace(face: FaceId): Promise<Uint8Array> {
  const pending = bytes.get(face)
  if (pending) return pending
  const request = fetch(`/fonts/${FACES[face]}.ttf`).then(async (response) => {
    if (!response.ok) throw new Error('The lettering could not be loaded.')
    return new Uint8Array(await response.arrayBuffer())
  })
  request.catch(() => bytes.delete(face))
  bytes.set(face, request)
  return request
}

/** Load only the faces a design needs. Repeat calls are served from memory. */
export async function loadFaces(faces: readonly FaceId[]): Promise<FontLibrary> {
  await Promise.all(
    faces.map(async (face) => {
      const data = await fetchFace(face)
      if (!parsed.has(face)) parsed.set(face, parseFont(data))
    }),
  )
  return parsed
}

export const loadTextFont = (): Promise<Uint8Array> => fetchFace(FALLBACK_FACE)
