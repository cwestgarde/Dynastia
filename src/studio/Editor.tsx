import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { THEME_ORDER, type ThemeId } from '../engine/themes.ts'
import { PeopleIndex } from '../import/people.ts'
import { follow } from '../ui/route.ts'
import { history, type History } from './design.ts'
import { Dialog, DownloadDialog } from './DownloadDialog.tsx'
import { picture } from './export.ts'
import type { Family } from './family.ts'
import { Icon } from './Icon.tsx'
import { DesignPanel, FamilyPanel, SizePanel, StylePanel, TitlePanel, type Change } from './Panels.tsx'
import { Press, settingsOf, type Proof } from './press.ts'
import { possiblyLiving, saveCopy } from './project.ts'
import { Stage } from './Stage.tsx'
import { Steps } from './Studio.tsx'

const TABS = ['Design', 'Style', 'Title', 'Family', 'Size'] as const
type Tab = (typeof TABS)[number]

function usePress(family: Family): Press | null {
  const [press, setPress] = useState<Press | null>(null)
  useEffect(() => {
    const next = new Press()
    next.open(family.graph)
    // oxlint-disable-next-line react/set-state-in-effect -- the worker is an external system
    setPress(next)
    return () => next.close()
  }, [family])
  return press
}

type Props = { family: Family; start: History; onKeep: (history: History) => void; onClear: () => void }

export function Editor({ family, start, onKeep, onClear }: Props) {
  const [state, dispatch] = useReducer(history, start)
  const design = state.present
  const press = usePress(family)
  const index = useMemo(() => new PeopleIndex(family.graph), [family])
  const [proof, setProof] = useState<Proof | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [thumbs, setThumbs] = useState<Partial<Record<ThemeId, string>>>({})
  const [tab, setTab] = useState<Tab>('Design')
  const [open, setOpen] = useState(true)
  const [framed, setFramed] = useState(true)
  const [full, setFull] = useState(false)
  const [dialog, setDialog] = useState<'download' | 'close' | null>(null)
  const [selected, setSelected] = useState<{ path: string; at: number } | null>(null)
  const saved = useRef(design)
  const drawnOnce = useRef(false)

  const change: Change = useCallback((patch, field) => {
    dispatch({ type: 'change', patch, at: Date.now(), ...(field ? { field } : {}) })
  }, [])

  useEffect(() => onKeep(state), [onKeep, state])

  // --- The poster itself ---------------------------------------------------
  useEffect(() => {
    if (!press) return
    let current = true
    const settings = settingsOf(design)
    const first = !drawnOnce.current
    const slow = setTimeout(() => { if (current && !first) setBusy(true) }, 350)
    const timer = setTimeout(() => {
      press.proof(settings, first).then(
        (next) => {
          if (!current) return
          drawnOnce.current = true
          setProof(next)
          setFailed(false)
        },
        () => { if (current) setFailed(true) },
      ).finally(() => {
        clearTimeout(slow)
        if (current) setBusy(false)
      })
    }, press.has(settings) || first ? 0 : 140)
    return () => {
      current = false
      clearTimeout(timer)
      clearTimeout(slow)
    }
  }, [press, design, attempt])

  // --- Small pictures of every design, using this family ---------------------
  const pictured = useRef(new Map<ThemeId, { key: string; url: string }>())
  useEffect(() => {
    if (!press || !proof || tab !== 'Design' || !open) return
    let current = true
    const timer = setTimeout(async () => {
      for (const theme of THEME_ORDER) {
        const settings = settingsOf(design, theme)
        const key = JSON.stringify(settings)
        if (pictured.current.get(theme)?.key === key) continue
        try {
          const small = await press.proof(settings)
          if (!current) return
          const url = URL.createObjectURL(await picture(small.svg, small.width, small.height, 400))
          if (!current) return URL.revokeObjectURL(url)
          const old = pictured.current.get(theme)
          pictured.current.set(theme, { key, url })
          setThumbs((all) => ({ ...all, [theme]: url }))
          if (old) setTimeout(() => URL.revokeObjectURL(old.url), 1000)
        } catch {
          if (!current) return
        }
      }
      if (current) press.warm()
    }, 700)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [press, proof, design, tab, open])
  useEffect(() => {
    const all = pictured.current
    return () => {
      all.forEach(({ url }) => URL.revokeObjectURL(url))
      all.clear()
    }
  }, [])

  // --- Keyboard, full screen and leaving -------------------------------------
  const closeFull = useCallback(() => {
    setFull(false)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
  }, [])
  function toggleFull(next: boolean) {
    if (!next) return closeFull()
    setFull(true)
    // Some phones have no full-screen mode; filling the page is enough there.
    void document.documentElement.requestFullscreen?.().catch(() => undefined)
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && full) return closeFull()
      if (!(event.metaKey || event.ctrlKey) || dialog) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      event.preventDefault()
      dispatch({ type: key === 'y' || event.shiftKey ? 'redo' : 'undo' })
    }
    const onScreen = (): void => { if (!document.fullscreenElement) setFull(false) }
    window.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onScreen)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onScreen)
    }
  }, [closeFull, dialog, full])
  useEffect(() => {
    if (family.sample) return
    const warn = (event: BeforeUnloadEvent): void => { if (saved.current !== design) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [design, family])

  function show(next: Tab) {
    if (next === tab && open) return setOpen(false)
    setTab(next)
    setOpen(true)
  }
  function editPerson(path: string) {
    setTab('Family')
    setOpen(true)
    setSelected({ path, at: Date.now() })
  }

  // These names stay on screen, so they are shown even when the poster says “Living”.
  const nameAt = (path: string): string => {
    const person = family.graph.people.get(proof?.labels.find((label) => label.path === path)?.personId ?? '')
    return person ? design.nameOverrides[person.id] ?? person.label : 'Someone'
  }
  const undecided = proof?.warnings.find((warning) => warning.code === 'multiple-families')
  const hidden = possiblyLiving(family.graph, design).filter((person) => !design.revealed[person.id]).length
  const notice = undecided
    ? `${nameAt(undecided.path)} has more than one set of parents. Choose which to show.`
    : hidden > 0 && Object.keys(design.revealed).length === 0
      ? `${hidden === 1 ? 'One person who may be living is' : `${hidden} people who may be living are`} shown as “Living”.`
      : proof && proof.populated === 1
        ? 'No parents are recorded for this person. Someone else may make a fuller tree.'
        : null
  const panel = { design, change }

  return (
    <div className={`studio${open ? '' : ' is-folded'}`} data-theme={design.theme}>
      <header className="bar">
        <a className="wordmark" href="/" onClick={follow('/')}><img src="/art/mark.svg" alt="" />Dynastia</a>
        <div className="bar__history">
          <button type="button" onClick={() => dispatch({ type: 'undo' })} disabled={state.past.length === 0} aria-label="Undo"><Icon name="undo" /><span>Undo</span></button>
          <button type="button" onClick={() => dispatch({ type: 'redo' })} disabled={state.future.length === 0} aria-label="Redo"><Icon name="redo" /><span>Redo</span></button>
        </div>
        <Steps now={dialog === 'download' ? 2 : 1} />
        {family.sample
          ? <a className="link bar__own" href="/studio" onClick={follow('/studio')}>Use my own family</a>
          : <button className="link bar__own" type="button" onClick={() => setDialog('close')}>Close this family</button>}
        <button className="button bar__save" type="button" disabled={!proof || !press} onClick={() => setDialog('download')}><Icon name="download" />Download</button>
      </header>

      <div className="work">
        <nav className="tabs" aria-label="Poster settings">
          {TABS.map((name) => (
            <button key={name} type="button" aria-expanded={open && tab === name} aria-controls="panel" onClick={() => show(name)}>
              {name}{name === 'Family' && undecided && <i className="tabs__dot"><span className="sr-only">, needs a choice</span></i>}
            </button>
          ))}
        </nav>
        {open && (
          <aside className="panel" id="panel" aria-label={tab}>
            <button className="panel__fold" type="button" onClick={() => setOpen(false)}><Icon name="fold" />Hide</button>
            {tab === 'Design' && <DesignPanel {...panel} thumbs={thumbs} />}
            {tab === 'Style' && <StylePanel {...panel} />}
            {tab === 'Title' && <TitlePanel {...panel} family={family} />}
            {tab === 'Family' && <FamilyPanel {...panel} family={family} proof={proof} index={index} selected={selected} />}
            {tab === 'Size' && <SizePanel {...panel} />}
          </aside>
        )}
        <div className="view">
          {notice && !full && (
            <div className="notice" role="status">
              <p>{notice}</p>
              <button className="link" type="button" onClick={() => { setTab('Family'); setOpen(true) }}>Review family</button>
            </div>
          )}
          <Stage
            proof={proof} busy={busy} failed={failed} framed={framed} full={full}
            onFramed={setFramed} onFull={toggleFull} onPerson={editPerson} onRetry={() => { setFailed(false); setAttempt((n) => n + 1) }}
          />
        </div>
      </div>

      {dialog === 'download' && press && proof && (
        <DownloadDialog design={design} family={family} press={press} proof={proof} nameAt={nameAt} onClose={() => setDialog(null)} onSaved={() => { saved.current = design }} />
      )}
      {dialog === 'close' && (
        <Dialog title="Close this family?" onClose={() => setDialog(null)}>
          <p>Everything about your family will be removed from this page. Your original file is not affected.</p>
          <div className="dialog__actions">
            <button className="button" type="button" onClick={onClear}>Close family</button>
            <button className="button button--quiet" type="button" onClick={() => { saveCopy(family.graph, design); saved.current = design }}>Save a copy first</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
