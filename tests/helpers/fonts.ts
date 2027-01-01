import { readFileSync } from 'node:fs'
import { FACES, parseFont, type FaceId, type FontLibrary } from '../../src/engine/type.ts'

const read = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(new URL(`../../public/fonts/${name}.ttf`, import.meta.url)))

let library: FontLibrary | null = null

export function testFonts(): FontLibrary {
  library ??= new Map(
    (Object.entries(FACES) as Array<[FaceId, string]>).map(([id, name]) => [id, parseFont(read(name))]),
  )
  return library
}

export const textFont = (): Uint8Array => read(FACES.garamond)
