import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { ThemeId } from '../engine/themes.ts'
import { Frame, type Moulding } from '../ui/Frame.tsx'
import { Icon } from './Icon.tsx'
import type { Proof } from './press.ts'

const MOULDINGS: Record<ThemeId, Moulding> = {
  botanical: 'walnut', imperial: 'gilt', evergreen: 'gilt', victorian: 'walnut', celestial: 'black', contemporary: 'oak',
}
const MAX = 7
type View = { zoom: number; x: number; y: number }
const WHOLE: View = { zoom: 1, x: 0, y: 0 }

type Layer = { url: string; proof: Proof }

/** Decode each new proof before showing it, then fade it over the last one. */
function useLayers(proof: Proof | null): Layer[] {
  const [layers, setLayers] = useState<Layer[]>([])
  const urls = useRef(new Set<string>())
  useEffect(() => {
    if (!proof) return
    let current = true
    const url = URL.createObjectURL(new Blob([proof.svg], { type: 'image/svg+xml' }))
    urls.current.add(url)
    const image = new Image()
    image.src = url
    const show = (): void => {
      if (current) setLayers((old) => [...old.slice(-1), { url, proof }])
    }
    image.decode().then(show, show)
    return () => { current = false }
  }, [proof])
  useEffect(() => {
    if (layers.length < 2) return
    const timer = setTimeout(() => setLayers((old) => old.slice(-1)), 650)
    return () => clearTimeout(timer)
  }, [layers])
  useEffect(() => {
    const live = new Set(layers.map((layer) => layer.url))
    const last = layers.at(-1)?.url
    for (const url of urls.current) {
      // Anything older than the visible proof is finished with.
      if (live.has(url)) continue
      if ([...urls.current].indexOf(url) < [...urls.current].indexOf(last ?? '')) {
        URL.revokeObjectURL(url)
        urls.current.delete(url)
      }
    }
  }, [layers])
  useEffect(() => {
    const all = urls.current
    return () => { all.forEach((url) => URL.revokeObjectURL(url)); all.clear() }
  }, [])
  return layers
}

type Props = {
  proof: Proof | null
  busy: boolean
  failed: boolean
  framed: boolean
  full: boolean
  onFramed: (framed: boolean) => void
  onFull: (full: boolean) => void
  onPerson: (path: string) => void
  onRetry: () => void
}

export function Stage({ proof, busy, failed, framed, full, onFramed, onFull, onPerson, onRetry }: Props) {
  const wall = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState({ width: 0, height: 0 })
  const [view, setView] = useState<View>(WHOLE)
  // The size the artwork is actually drawn at. It catches up when a zoom rests.
  const [drawn, setDrawn] = useState(1)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const travelled = useRef(0)
  const layers = useLayers(proof)
  const shown = layers.at(-1)?.proof ?? null
  const ratio = shown ? shown.width / shown.height : 4 / 3

  const pad = Math.min(56, Math.max(14, room.width * 0.045))
  const fit = Math.max(120, Math.min(room.width - pad * 2, (room.height - pad * 2) * ratio))

  useLayoutEffect(() => {
    const element = wall.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setRoom({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const settle = useCallback((next: View): View => {
    const zoom = Math.min(MAX, Math.max(1, next.zoom))
    const limitX = Math.max(0, (fit * zoom - room.width) / 2 + pad)
    const limitY = Math.max(0, ((fit / ratio) * zoom - room.height) / 2 + pad)
    const hold = (v: number, limit: number): number => (zoom === 1 ? 0 : Math.min(limit, Math.max(-limit, v)))
    return { zoom, x: hold(next.x, limitX), y: hold(next.y, limitY) }
  }, [fit, pad, ratio, room])

  /** Zoom about a point, given from the centre of the wall. */
  const zoomAt = useCallback((factor: number, x = 0, y = 0) => {
    setView((old) => {
      const zoom = Math.min(MAX, Math.max(1, old.zoom * factor))
      const k = zoom / old.zoom
      return settle({ zoom, x: x - (x - old.x) * k, y: y - (y - old.y) * k })
    })
  }, [settle])

  useEffect(() => {
    const timer = setTimeout(() => setDrawn(view.zoom), 200)
    return () => clearTimeout(timer)
  }, [view.zoom])

  const fromCentre = useCallback((x: number, y: number): [number, number] => {
    const box = wall.current?.getBoundingClientRect()
    return box ? [x - box.left - box.width / 2, y - box.top - box.height / 2] : [0, 0]
  }, [])

  // React's wheel listener is passive, so pinch-to-zoom needs a native one.
  useEffect(() => {
    const element = wall.current
    if (!element) return
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault()
      if (event.ctrlKey || event.metaKey) zoomAt(Math.exp(-event.deltaY * 0.01), ...fromCentre(event.clientX, event.clientY))
      else setView((old) => settle({ ...old, x: old.x - event.deltaX, y: old.y - event.deltaY }))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [fromCentre, settle, zoomAt])

  function onPointerDown(event: PointerEvent) {
    if (pointers.current.size === 0) travelled.current = 0
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }
  function onPointerMove(event: PointerEvent) {
    const last = pointers.current.get(event.pointerId)
    if (!last) return
    const now = { x: event.clientX, y: event.clientY }
    const others = [...pointers.current.entries()].filter(([id]) => id !== event.pointerId).map(([, p]) => p)
    pointers.current.set(event.pointerId, now)
    travelled.current += Math.hypot(now.x - last.x, now.y - last.y)
    // Capture only once it is clearly a drag, so a tap still reaches a name.
    if (travelled.current > 6) wall.current?.setPointerCapture(event.pointerId)
    const other = others[0]
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y)
      const after = Math.hypot(now.x - other.x, now.y - other.y)
      if (before > 0) zoomAt(after / before, ...fromCentre((now.x + other.x) / 2, (now.y + other.y) / 2))
    } else {
      setView((old) => settle({ ...old, x: old.x + now.x - last.x, y: old.y + now.y - last.y }))
    }
  }
  function onPointerEnd(event: PointerEvent) {
    pointers.current.delete(event.pointerId)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.target !== event.currentTarget) return
    const move = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[event.key]
    if (move) setView((old) => settle({ ...old, x: old.x + move[0]!, y: old.y + move[1]! }))
    else if (event.key === '+' || event.key === '=') zoomAt(1.4)
    else if (event.key === '-') zoomAt(1 / 1.4)
    else if (event.key === '0') setView(WHOLE)
    else return
    event.preventDefault()
  }

  const width = fit * drawn
  const at = settle(view)
  const sheet = shown && (
    <div className="sheet" style={{ aspectRatio: String(ratio) }}>
      {layers.map((layer, i) => (
        <img key={layer.url} src={layer.url} className={i > 0 ? 'is-arriving' : undefined} alt={i === layers.length - 1 ? `Your poster: ${shown.title}` : ''} draggable={false} />
      ))}
      {!full && shown.labels.map((label) => label.box && (
        <button
          key={label.path} type="button" className="sheet__name" tabIndex={-1}
          aria-label={`Edit ${label.name}`} title={`Edit ${label.name}`}
          style={{
            left: `${((label.box.x - 5) / shown.width) * 100}%`, top: `${((label.box.y - 4) / shown.height) * 100}%`,
            width: `${((label.box.width + 10) / shown.width) * 100}%`, height: `${((label.box.height + 8) / shown.height) * 100}%`,
          }}
          onClick={() => { if (travelled.current <= 6) onPerson(label.path) }}
        />
      ))}
    </div>
  )

  return (
    <section className={`stage${full ? ' stage--full' : ''}`} aria-label="Your poster" data-theme={shown?.theme}>
      <div
        ref={wall} className={`wall${at.zoom > 1 ? ' is-close' : ''}`} tabIndex={0} role="group"
        aria-label="Poster preview. Use plus and minus to zoom, and the arrow keys to move."
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
        onDoubleClick={(event) => (at.zoom > 1 ? setView(WHOLE) : zoomAt(2.8, ...fromCentre(event.clientX, event.clientY)))}
        onKeyDown={onKeyDown}
      >
        {sheet && room.width > 0 && (
          <div className="wall__hang" style={{ width, transform: `translate(calc(-50% + ${at.x}px), calc(-50% + ${at.y}px)) scale(${at.zoom / drawn})` }}>
            {framed ? <Frame moulding={MOULDINGS[shown.theme]}>{sheet}</Frame> : <div className="bare">{sheet}</div>}
          </div>
        )}
        {!shown && !failed && <p className="wall__note" role="status">Drawing your family tree…</p>}
        {failed && (
          <div className="wall__note" role="alert">
            <p>This design could not be drawn just now. Your choices are safe.</p>
            <button className="button" type="button" onClick={onRetry}>Try again</button>
          </div>
        )}
        {busy && shown && <p className="wall__busy" role="status">Redrawing…</p>}
      </div>
      <div className="tools" role="toolbar" aria-label="View">
        <button type="button" onClick={() => zoomAt(1 / 1.5)} disabled={at.zoom <= 1} aria-label="Zoom out"><Icon name="minus" /></button>
        <button type="button" onClick={() => zoomAt(1.5)} disabled={at.zoom >= MAX} aria-label="Zoom in"><Icon name="plus" /></button>
        <button type="button" onClick={() => setView(WHOLE)} disabled={at.zoom <= 1} aria-label="Show the whole picture"><Icon name="whole" /><span>Whole picture</span></button>
        <button type="button" onClick={() => onFramed(!framed)} aria-pressed={framed} aria-label="Show in a frame"><Icon name="frame" /><span>Frame</span></button>
        <button type="button" onClick={() => { setView(WHOLE); onFull(!full) }} aria-label={full ? 'Close full screen' : 'Full screen'}>
          <Icon name={full ? 'close' : 'full'} /><span>{full ? 'Close' : 'Full screen'}</span>
        </button>
      </div>
    </section>
  )
}
