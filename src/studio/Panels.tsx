import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PAPERS } from '../engine/paper.ts'
import { LETTERING, THEME_ORDER, THEMES, type LetteringId, type ThemeId } from '../engine/themes.ts'
import type { PeopleIndex } from '../import/people.ts'
import { PersonSearch } from './Choose.tsx'
import type { Design } from './design.ts'
import { designFor, lineName, parentChoices, relation, suggestedDedication, type Family } from './family.ts'
import { possiblyLiving } from './project.ts'
import type { Proof } from './press.ts'

export type Change = (patch: Partial<Design>, field?: string) => void
type Panel = { design: Design; change: Change }

function Choices<T extends string | number>({ legend, name, value, options, onPick, className = 'segments', hint }: {
  legend: string; name: string; value: T | null; className?: string; hint?: ReactNode
  options: ReadonlyArray<{ id: T; label: ReactNode }>; onPick: (id: T) => void
}) {
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      {hint && <p className="hint">{hint}</p>}
      <div className={className}>
        {options.map((option) => (
          <label key={option.id} className={option.id === value ? 'is-on' : undefined}>
            <input type="radio" name={name} checked={option.id === value} onChange={() => onPick(option.id)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function DesignPanel({ design, change, thumbs }: Panel & { thumbs: Partial<Record<ThemeId, string>> }) {
  return (
    <>
      <Choices
        legend="Choose a design" name="theme" className="thumbs" value={design.theme} onPick={(theme) => change({ theme })}
        options={THEME_ORDER.map((id) => ({
          id,
          label: (
            <>
              <img src={thumbs[id] ?? `/art/${id}-900.webp`} className={thumbs[id] ? 'is-ready' : undefined} alt="" width="320" height="240" />
              <span>{THEMES[id].name}</span>
            </>
          ),
        }))}
      />
      <p className="about">{THEMES[design.theme].description}</p>
    </>
  )
}

export function StylePanel({ design, change }: Panel) {
  const theme = THEMES[design.theme]
  return (
    <>
      <Choices
        legend="Colours" name="colours" className="swatches"
        value={design.colourways[theme.id] ?? theme.colourways[0].id}
        onPick={(id) => change({ colourways: { ...design.colourways, [theme.id]: id } })}
        options={theme.colourways.map((c) => ({
          id: c.id,
          label: (
            <>
              <span className="swatches__set" aria-hidden="true">
                {[c.paper, c.ground, c.tints[1] ?? c.soft, c.accent, c.ink].map((colour, i) => <i key={i} style={{ background: colour }} />)}
              </span>
              <span>{c.name}</span>
            </>
          ),
        }))}
      />
      <Choices
        legend="Lettering" name="lettering" className="letters" value={design.lettering} onPick={(lettering) => change({ lettering })}
        options={(Object.keys(LETTERING) as LetteringId[]).map((id) => ({
          id,
          label: <><span className={`letters__sample letters__sample--${id === 'original' ? theme.id : id}`}>Eleanor Hart</span><span>{LETTERING[id].name}</span></>,
        }))}
      />
      <Choices
        legend="Size of names" name="name-size" value={design.nameScale} onPick={(nameScale) => change({ nameScale })}
        hint="Names grow only where there is room for them."
        options={[{ id: 0.88, label: 'Smaller' }, { id: 1, label: 'Standard' }, { id: 1.16, label: 'Larger' }]}
      />
      <Choices
        legend="Dates" name="dates" value={design.dates} onPick={(dates) => change({ dates })}
        options={[{ id: 'years', label: 'Years' }, { id: 'full', label: 'Full dates' }, { id: 'none', label: 'None' }]}
      />
    </>
  )
}

export function TitlePanel({ design, change, family }: Panel & { family: Family }) {
  const idea = suggestedDedication(family.graph, design)
  return (
    <>
      <div className="field">
        <label htmlFor="title">Title</label>
        <input id="title" type="text" maxLength={80} value={design.title} onChange={(event) => change({ title: event.target.value }, 'title')} />
        {design.title.trim() === '' && <p className="hint">Left empty, this will read “Our Family”.</p>}
      </div>
      <div className="field">
        <label htmlFor="dedication">Smaller line beneath</label>
        <p className="hint">A dedication, a place, or a wedding date. Leave it empty if you prefer.</p>
        <textarea
          id="dedication" rows={3} maxLength={120} value={design.dedication}
          onChange={(event) => change({ dedication: event.target.value.replace(/\n/g, ' ') }, 'dedication')}
        />
        {design.dedication !== idea && <button className="link" type="button" onClick={() => change({ dedication: idea })}>Use “{idea}”</button>}
      </div>
    </>
  )
}

export function FamilyPanel({ design, change, family, proof, index, selected }: Panel & {
  family: Family; proof: Proof | null; index: PeopleIndex; selected: { path: string; at: number } | null
}) {
  const [searching, setSearching] = useState(false)
  const fields = useRef(new Map<string, HTMLInputElement>())
  const { graph } = family
  const labels = proof?.labels ?? []
  const living = possiblyLiving(graph, design)
  const choices = parentChoices(graph, design, labels)
  const focal = graph.people.get(design.focalId)

  useEffect(() => {
    if (!selected) return
    const field = fields.current.get(selected.path)
    field?.scrollIntoView({ block: 'center' })
    field?.focus({ preventScroll: true })
  }, [selected])

  if (searching) {
    return (
      <>
        <button className="link" type="button" onClick={() => setSearching(false)}>Back to this tree</button>
        <PersonSearch index={index} onChoose={(id) => { change(designFor(graph, id, design)); setSearching(false) }} />
      </>
    )
  }

  const people = labels.filter((label) => label.personId)
  const generations = [...new Set(people.map((label) => label.path.length - 1))].sort((a, b) => a - b)
  return (
    <>
      <div className="field">
        <h3>This tree begins with</h3>
        <p className="focal">{focal ? design.nameOverrides[focal.id] ?? focal.label : ''}</p>
        <button className="link" type="button" onClick={() => setSearching(true)}>Choose someone else</button>
      </div>

      <Choices
        legend="Generations to show" name="generations" value={design.generations} onPick={(generations) => change({ generations })}
        options={[3, 4, 5].map((id) => ({ id, label: String(id) }))}
        hint={proof && (proof.populated === proof.capacity
          ? `All ${proof.capacity} places are filled.`
          : `${proof.populated} of ${proof.capacity} places are filled. The others are left open.`)}
      />

      {choices.map((choice) => (
        <Choices
          key={choice.path} legend={`Parents of ${choice.name}`} name={`parents-${choice.path}`} className="options" value={choice.chosen}
          hint="The file records more than one set of parents. Choose which to show."
          onPick={(id) => change({ familyChoices: { ...Object.fromEntries(Object.entries(design.familyChoices).filter(([path]) => !path.startsWith(choice.path) || path === choice.path)), [choice.path]: id } })}
          options={choice.options.map((option) => ({ id: option.id, label: <span><strong>{option.kind}</strong><br />{option.parents}</span> }))}
        />
      ))}

      {living.length > 0 && (
        <fieldset className="field">
          <legend>People who may be living</legend>
          <p className="hint">No death is recorded for {living.length === 1 ? 'this person' : 'these people'}, so the poster says “Living”. Tick a name to print it, with its dates.</p>
          <div className="options">
            {living.map((person) => (
              <label key={person.id} className={design.revealed[person.id] ? 'is-on' : undefined}>
                <input
                  type="checkbox" checked={design.revealed[person.id] ?? false}
                  onChange={(event) => change({ revealed: { ...design.revealed, [person.id]: event.target.checked } })}
                />
                <span>{person.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="field">
        <h3>How names are printed</h3>
        <p className="hint">Change a spelling or shorten a long name. Your family file stays as it is.</p>
        {generations.map((generation) => (
          <section key={generation} className="line">
            {generation > 0 && <h4>{lineName(generation)}</h4>}
            {people.filter((label) => label.path.length - 1 === generation).map((label) => {
              const person = graph.people.get(label.personId!)!
              const override = design.nameOverrides[person.id]
              const masked = !person.deathRecorded && !design.revealed[person.id]
              const id = `name-${label.path}`
              return (
                <div key={label.path} className="name">
                  <label htmlFor={id}>{relation(label.path)}</label>
                  <input
                    id={id} type="text" maxLength={120} spellCheck={false} disabled={masked}
                    ref={(element) => { if (element) fields.current.set(label.path, element); else fields.current.delete(label.path) }}
                    value={masked ? 'Living' : override ?? person.label}
                    onChange={(event) => change({ nameOverrides: { ...design.nameOverrides, [person.id]: event.target.value } }, `name-${person.id}`)}
                    onBlur={() => {
                      if (override !== undefined && override.trim() === '') change({ nameOverrides: without(design.nameOverrides, person.id) })
                    }}
                  />
                  {override !== undefined && override !== person.label && !masked && (
                    <button className="link" type="button" onClick={() => change({ nameOverrides: without(design.nameOverrides, person.id) })}>Use the original, {person.label}</button>
                  )}
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </>
  )
}

const without = (record: Record<string, string>, id: string): Record<string, string> =>
  Object.fromEntries(Object.entries(record).filter(([key]) => key !== id))

export function SizePanel({ design, change }: Panel) {
  const notes = { '24x18': '61 × 45.7 cm. Common in North America.', A2: '59.4 × 42 cm. Common everywhere else.' } as const
  return (
    <>
      <Choices
        legend="Size of the print" name="paper" className="papers" value={design.paper} onPick={(paper) => change({ paper })}
        options={(['24x18', 'A2'] as const).map((id) => ({
          id,
          label: (
            <>
              <i aria-hidden="true" style={{ width: `${PAPERS[id].width / 24}px`, height: `${PAPERS[id].height / 24}px` }} />
              <span><strong>{PAPERS[id].label}</strong><br />{notes[id]}</span>
            </>
          ),
        }))}
      />
      <p className="about">Both are standard frame sizes. The artwork keeps 12 mm clear at every edge, so nothing is hidden by the frame.</p>
    </>
  )
}
