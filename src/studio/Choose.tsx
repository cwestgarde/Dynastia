import { useDeferredValue, useMemo, useState } from 'react'
import type { PeopleIndex } from '../import/people.ts'
import { Icon } from './Icon.tsx'

type Props = { index: PeopleIndex; gaps?: number; onChoose: (id: string) => void; onBack?: () => void }

export function PersonSearch({ index, onChoose }: Pick<Props, 'index' | 'onChoose'>) {
  const [query, setQuery] = useState('')
  const wanted = useDeferredValue(query)
  const found = useMemo(() => index.search(wanted), [index, wanted])
  return (
    <div className="search">
      <label htmlFor="person-search">Search by name</label>
      <div className="search__field">
        <Icon name="search" />
        <input id="person-search" type="search" value={query} autoComplete="off" spellCheck={false} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <p className="search__count" role="status">
        {wanted.trim()
          ? found.length === 0 ? 'No one by that name. Try a surname on its own, or another spelling.' : `${found.length === 40 ? 'The first 40' : found.length} found`
          : 'These people have the most ancestors recorded'}
      </p>
      <ul className="people">
        {found.map((person) => (
          <li key={person.id}>
            <button type="button" onClick={() => onChoose(person.id)}>
              <span className="people__name">{person.name}</span>
              <span className="people__dates">{person.dates}</span>
              <span className="people__parents">{person.parents}</span>
              <span className="people__reach">{person.reach > 1 ? `${person.reach - 1} ${person.reach === 2 ? 'ancestor' : 'ancestors'}` : 'No ancestors'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Choose({ index, gaps = 0, onChoose, onBack }: Props) {
  return (
    <main className="choose">
      <div className="choose__head">
        <h1>Whose ancestors shall we show?</h1>
        <p className="lede">Choose the person at the heart of the tree. Their parents, grandparents and earlier ancestors will grow from there.</p>
        <p>We found {index.size.toLocaleString()} {index.size === 1 ? 'person' : 'people'} in your file.</p>
        {gaps > 0 && <p className="assurance">Some family links in the file are incomplete. Nothing was guessed, so those places may be left open.</p>}
        <button className="link" type="button" onClick={onBack}>Choose a different file</button>
      </div>
      <PersonSearch index={index} onChoose={onChoose} />
    </main>
  )
}
