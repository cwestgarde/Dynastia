import { useEffect, useRef, useState, type DragEvent } from 'react'
import { ExportGuide } from '../site/ExportGuide.tsx'
import { follow } from '../ui/route.ts'
import { Sprig } from '../ui/Sprig.tsx'

export function Welcome({ onFile, problem }: { onFile: (file: File) => void; problem?: string | undefined }) {
  const input = useRef<HTMLInputElement>(null)
  const alert = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)

  useEffect(() => {
    if (problem) alert.current?.focus()
  }, [problem])

  function drop(event: DragEvent) {
    event.preventDefault()
    setOver(false)
    const file = event.dataTransfer.files[0]
    if (file) onFile(file)
  }

  return (
    <main className="welcome" onDragOver={(event) => { event.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <img className="welcome__bough" src="/art/bough.svg" alt="" />
      <div className="welcome__body">
        <h1>Let’s begin with your family.</h1>
        <p className="lede">Choose the file saved from your family tree program. Its name usually ends in <strong>.ged</strong>.</p>
        {problem && (
          <div className="problem" role="alert" tabIndex={-1} ref={alert}>
            <h2>We could not open that file</h2>
            <p>{problem}</p>
          </div>
        )}
        <div className={`drop${over ? ' is-over' : ''}`}>
          <button className="button" type="button" onClick={() => input.current?.click()}>Choose your family file</button>
          <p>or drag it onto this page</p>
          <input
            ref={input} className="sr-only" type="file" tabIndex={-1} aria-label="Family file" accept=".ged,.gedcom,.json"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) onFile(file)
            }}
          />
        </div>
        <p className="assurance">The file is opened on this device and is not uploaded.</p>
        <ExportGuide />
        <div className="welcome__other">
          <p>No file to hand? <a className="link" href="/studio/sample" onClick={follow('/studio/sample')}>Explore a sample family</a></p>
          <p>Coming back to a poster you saved? Choose that file above, and it will open just as you left it.</p>
        </div>
      </div>
    </main>
  )
}

export function Reading({ share, onCancel }: { share: number; onCancel: () => void }) {
  return (
    <main className="reading">
      <Sprig />
      <h1>Reading your family file</h1>
      <progress value={Math.max(0.03, share)} aria-label="Reading progress" />
      <p>Gathering names, dates and parents. This usually takes a few seconds.</p>
      <button className="link" type="button" onClick={onCancel}>Stop and choose another file</button>
    </main>
  )
}
