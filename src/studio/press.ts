import type { Graph } from '../engine/model.ts'
import type { Design } from './design.ts'
import type { PosterSettings, PressReply, PressRequest, Proof } from './press.worker.ts'
import type { ThemeId } from '../engine/themes.ts'

export type { Proof } from './press.worker.ts'

export function settingsOf(design: Design, theme: ThemeId = design.theme): PosterSettings {
  const colourway = design.colourways[theme]
  return {
    focalId: design.focalId,
    generations: design.generations,
    paper: design.paper,
    title: design.title,
    dedication: design.dedication,
    theme,
    ...(colourway ? { colourway } : {}),
    lettering: design.lettering,
    nameScale: design.nameScale,
    dates: design.dates,
    privacy: 'mask',
    nameOverrides: design.nameOverrides,
    familyChoices: design.familyChoices,
    revealed: design.revealed,
  }
}

type Waiting = { resolve: (reply: PressReply) => void; reject: (reason: Error) => void }

/** Talks to the press worker and remembers recent proofs. */
export class Press {
  private worker = new Worker(new URL('./press.worker.ts', import.meta.url), { type: 'module' })
  private waiting = new Map<number, Waiting>()
  private proofs = new Map<string, Promise<Proof>>()
  private next = 1

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<PressReply>) => {
      const job = this.waiting.get(data.id)
      this.waiting.delete(data.id)
      if (data.type === 'failed') job?.reject(new Error('The poster could not be drawn.'))
      else job?.resolve(data)
    }
    this.worker.onerror = () => {
      for (const job of this.waiting.values()) job.reject(new Error('The poster could not be drawn.'))
      this.waiting.clear()
    }
  }

  private send(request: PressRequest): void {
    this.worker.postMessage(request)
  }

  open(graph: Graph): void {
    this.proofs.clear()
    this.send({ type: 'family', graph })
  }

  warm(): void {
    this.send({ type: 'warm' })
  }

  private ask(build: (id: number) => PressRequest): Promise<PressReply> {
    const id = this.next
    this.next += 1
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject })
      this.send(build(id))
    })
  }

  has(settings: PosterSettings): boolean {
    return this.proofs.has(JSON.stringify(settings))
  }

  proof(settings: PosterSettings, reveal = false): Promise<Proof> {
    const key = JSON.stringify(settings)
    const hit = this.proofs.get(key)
    if (hit && !reveal) return hit
    const job = this.ask((id) => ({ type: 'proof', id, settings, reveal })).then((reply) => {
      if (reply.type !== 'proof') throw new Error('Unexpected reply')
      return reply.proof
    })
    if (!reveal) {
      this.proofs.set(key, job)
      job.catch(() => this.proofs.delete(key))
      if (this.proofs.size > 24) this.proofs.delete(this.proofs.keys().next().value!)
    }
    return job
  }

  async pdf(settings: PosterSettings): Promise<Uint8Array<ArrayBuffer>> {
    const reply = await this.ask((id) => ({ type: 'pdf', id, settings }))
    if (reply.type !== 'pdf') throw new Error('Unexpected reply')
    return reply.bytes
  }

  /** Forget the family completely. */
  close(): void {
    this.worker.terminate()
    this.proofs.clear()
    this.waiting.clear()
  }
}
