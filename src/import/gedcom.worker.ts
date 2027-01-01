import { ImportError, LIMITS, parseGedcom, type ImportResult } from './gedcom.ts'

export type ReaderMessage =
  | { type: 'progress'; share: number }
  | { type: 'done'; result: ImportResult }
  | { type: 'failed'; problem: string; message: string }

const scope = self as unknown as { postMessage: (message: ReaderMessage) => void; onmessage: ((event: MessageEvent<File>) => void) | null }

scope.onmessage = async (event) => {
  try {
    const file = event.data
    if (file.size > LIMITS.bytes) {
      throw new ImportError('too-large', 'This file is larger than 10 MB. Try exporting only your direct ancestors, without photographs.')
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    scope.postMessage({ type: 'done', result: parseGedcom(bytes, (share) => scope.postMessage({ type: 'progress', share })) })
  } catch (cause) {
    // Only our own wording is passed on, never a raw error that may quote the file.
    const known = cause instanceof ImportError
    scope.postMessage({
      type: 'failed',
      problem: known ? cause.problem : 'malformed',
      message: known ? cause.message : 'This file could not be read. Please export it again from your family tree program.',
    })
  }
}
