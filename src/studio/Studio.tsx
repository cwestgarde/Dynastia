import { useEffect, useRef, useState } from 'react'
import { createGraph } from '../engine/graph.ts'
import { THEME_ORDER } from '../engine/themes.ts'
import { SAMPLE } from '../fixtures/sample.ts'
import type { ReaderMessage } from '../import/gedcom.worker.ts'
import { LIMITS } from '../import/gedcom.ts'
import { PeopleIndex } from '../import/people.ts'
import { follow, go } from '../ui/route.ts'
import { Choose } from './Choose.tsx'
import { openHistory, type History } from './design.ts'
import { Editor } from './Editor.tsx'
import { designFor, type Family } from './family.ts'
import { openProject, PROJECT_LIMIT } from './project.ts'
import { Reading, Welcome } from './Welcome.tsx'
import './studio.css'

type Phase =
  | { kind: 'welcome'; problem?: string }
  | { kind: 'reading'; share: number }
  | { kind: 'choose'; family: Family }
  | { kind: 'edit'; family: Family; start: History }

/** Kept only in this page's memory, so a trip to the home page loses nothing. */
let kept: { family: Family; history: History } | null = null

function openSample(): Phase {
  const asked = new URLSearchParams(window.location.search).get('design')
  const theme = THEME_ORDER.find((id) => id === asked) ?? 'botanical'
  const design = { ...designFor(SAMPLE.graph, SAMPLE.focalId), title: SAMPLE.title, dedication: SAMPLE.dedication, theme }
  return { kind: 'edit', family: { graph: SAMPLE.graph, sample: true, gaps: 0 }, start: openHistory(design) }
}

export default function Studio({ sample }: { sample: boolean }) {
  const [phase, setPhase] = useState<Phase>(() =>
    sample ? openSample() : kept ? { kind: 'edit', family: kept.family, start: kept.history } : { kind: 'welcome' },
  )
  const reader = useRef<Worker | null>(null)

  useEffect(() => {
    document.title = 'Studio | Dynastia'
    return () => {
      document.title = 'Dynastia | Family trees, beautifully made for the wall'
      reader.current?.terminate()
    }
  }, [])

  function stopReading() {
    reader.current?.terminate()
    reader.current = null
  }

  async function openSaved(file: File) {
    const problem = 'This saved poster could not be opened. It may be damaged, or from a newer version.'
    if (file.size > PROJECT_LIMIT) return setPhase({ kind: 'welcome', problem })
    try {
      const { graph, design } = openProject(await file.text())
      setPhase({ kind: 'edit', family: { graph, sample: false, gaps: 0 }, start: openHistory(design) })
    } catch {
      setPhase({ kind: 'welcome', problem })
    }
  }

  function openFile(file: File) {
    stopReading()
    if (/\.json$/i.test(file.name)) return void openSaved(file)
    if (/\.(zip|rar|7z|gz)$/i.test(file.name)) {
      return setPhase({ kind: 'welcome', problem: 'This is a compressed folder. Please open it first, then choose the file inside that ends in .ged.' })
    }
    if (file.size > LIMITS.bytes) {
      return setPhase({ kind: 'welcome', problem: 'This file is larger than 10 MB. Try exporting only your direct ancestors, without photographs.' })
    }
    setPhase({ kind: 'reading', share: 0 })
    const worker = new Worker(new URL('../import/gedcom.worker.ts', import.meta.url), { type: 'module' })
    reader.current = worker
    const fail = (problem: string): void => {
      stopReading()
      setPhase({ kind: 'welcome', problem })
    }
    worker.onmessage = ({ data }: MessageEvent<ReaderMessage>) => {
      if (reader.current !== worker) return
      if (data.type === 'progress') return setPhase({ kind: 'reading', share: data.share })
      if (data.type === 'failed') return fail(data.message)
      stopReading()
      const { graph, issues } = createGraph(data.result.people, data.result.families)
      const gaps = new Set([...data.result.issues, ...issues].map((issue) => issue.message)).size
      setPhase({ kind: 'choose', family: { graph, sample: false, gaps } })
    }
    worker.onerror = () => fail('This file could not be read. Please export it again from your family tree program.')
    worker.postMessage(file)
  }

  function clear() {
    kept = null
    stopReading()
    if (sample) go('/studio')
    else setPhase({ kind: 'welcome' })
  }

  if (phase.kind === 'edit') {
    const { family } = phase
    return (
      <Editor
        family={family}
        start={phase.start}
        onKeep={(history) => { if (!family.sample) kept = { family, history } }}
        onClear={clear}
      />
    )
  }
  return (
    <div className="lobby">
      <header className="lobby__bar">
        <a className="wordmark" href="/" onClick={follow('/')}><img src="/art/mark.svg" alt="" />Dynastia</a>
        <Steps now={0} />
      </header>
      {phase.kind === 'welcome' && <Welcome onFile={openFile} problem={phase.problem} />}
      {phase.kind === 'reading' && <Reading share={phase.share} onCancel={() => { stopReading(); setPhase({ kind: 'welcome' }) }} />}
      {phase.kind === 'choose' && (
        <Choose
          index={new PeopleIndex(phase.family.graph)}
          gaps={phase.family.gaps}
          onChoose={(id) => setPhase({ kind: 'edit', family: phase.family, start: openHistory(designFor(phase.family.graph, id)) })}
          onBack={clear}
        />
      )}
    </div>
  )
}

export function Steps({ now }: { now: number }) {
  return (
    <ol className="steps" aria-label="Progress">
      {['Your family', 'Design', 'Print'].map((name, i) => (
        <li key={name} aria-current={i === now ? 'step' : undefined} className={i < now ? 'is-done' : undefined}>{name}</li>
      ))}
    </ol>
  )
}
