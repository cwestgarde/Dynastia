import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PAPERS } from '../engine/paper.ts'
import type { Design } from './design.ts'
import { download, picture } from './export.ts'
import { plainWarnings, type Family } from './family.ts'
import { settingsOf, type Press } from './press.ts'
import { possiblyLiving, saveCopy } from './project.ts'
import { Icon } from './Icon.tsx'
import type { Proof } from './press.ts'

export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = ref.current
    if (element && !element.open) element.showModal()
  }, [])
  return (
    <dialog
      ref={ref} className={`dialog${wide ? ' dialog--wide' : ''}`} aria-labelledby="dialog-title" onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}
    >
      <div className="dialog__body">
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="dialog__close" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

type Props = { design: Design; family: Family; press: Press; proof: Proof; nameAt: (path: string) => string; onClose: () => void; onSaved: () => void }

export function DownloadDialog({ design, family, press, proof, nameAt, onClose, onSaved }: Props) {
  const [working, setWorking] = useState<string | null>(null)
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null)
  const warnings = plainWarnings(proof.warnings, nameAt)
  const hidden = possiblyLiving(family.graph, design).filter((person) => !design.revealed[person.id]).length
  const paper = PAPERS[design.paper].label

  async function run(name: string, done: string, job: () => Promise<void> | void) {
    setWorking(name)
    setSaid(null)
    try {
      await job()
      setSaid({ text: done })
    } catch {
      setSaid({ text: 'That file could not be made. Please try once more.', bad: true })
    } finally {
      setWorking(null)
    }
  }

  return (
    <Dialog title="Your poster is ready to save" onClose={onClose} wide>
      {(warnings.length > 0 || hidden > 0) && (
        <section className="review">
          <h3>Worth checking first</h3>
          <ul>
            {warnings.map((text) => <li key={text}>{text}</li>)}
            {hidden > 0 && <li>{hidden === 1 ? 'One person is' : `${hidden} people are`} shown as “Living”. You can change this under Family.</li>}
          </ul>
        </section>
      )}
      <div className="save save--main">
        <div>
          <h3>For printing and framing</h3>
          <p>A PDF, {paper}, one page. Give this file to your print shop.</p>
        </div>
        <button
          className="button" type="button" disabled={working !== null}
          onClick={() => void run('pdf', 'Your print file is in your downloads, named family-tree.pdf.', async () => {
            download(await press.pdf(settingsOf(design)), 'application/pdf', 'family-tree.pdf')
          })}
        >
          <Icon name="download" />{working === 'pdf' ? 'Preparing…' : 'Download PDF'}
        </button>
      </div>
      <p className={`said${said?.bad ? ' is-bad' : ''}`} role="status">{said?.text}</p>
      <p className="advice">Ask for heavy matte or cotton paper, printed at <strong>actual size</strong> with no scaling. Check every name and a small test print before ordering the full size.</p>
      <div className="save">
        <div>
          <h3>For sharing on a screen</h3>
          <p>A picture to send to relatives. Use the PDF for printing.</p>
        </div>
        <button
          className="button button--quiet" type="button" disabled={working !== null}
          onClick={() => void run('png', 'The picture is in your downloads, named family-tree.png.', async () => {
            const { svg } = await press.proof(settingsOf(design))
            download(await picture(svg, proof.width, proof.height, 2400), 'image/png', 'family-tree.png')
          })}
        >{working === 'png' ? 'Preparing…' : 'Save picture'}</button>
      </div>
      <div className="save">
        <div>
          <h3>To continue another day</h3>
          <p>A copy you can reopen here. It contains your family’s names and dates, including anyone shown as “Living”, so keep it somewhere private.</p>
        </div>
        <button
          className="button button--quiet" type="button" disabled={working !== null}
          onClick={() => void run('copy', 'Your copy is in your downloads, named family-tree-poster.json.', () => { saveCopy(family.graph, design); onSaved() })}
        >Save a copy</button>
      </div>
      <button
        className="link" type="button" disabled={working !== null}
        onClick={() => void run('svg', 'The artwork is in your downloads, named family-tree.svg.', async () => {
          download((await press.proof(settingsOf(design))).svg, 'image/svg+xml', 'family-tree.svg')
        })}
      >Save as SVG, for designers</button>
    </Dialog>
  )
}
