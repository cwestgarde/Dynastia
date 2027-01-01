import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { THEME_ORDER, THEMES, type ThemeId } from '../engine/themes.ts'
import { Frame, type Moulding } from '../ui/Frame.tsx'
import { follow } from '../ui/route.ts'
import { Sprig } from '../ui/Sprig.tsx'
import { ExportGuide } from './ExportGuide.tsx'
import './site.css'

const art = (name: string): { src: string; srcSet: string } => ({
  src: `/art/${name}-900.webp`,
  srcSet: `/art/${name}-900.webp 900w, /art/${name}-1800.webp 1800w`,
})

const MOULDINGS: Record<ThemeId, Moulding> = {
  botanical: 'walnut', imperial: 'gilt', evergreen: 'gilt', victorian: 'walnut', celestial: 'black', contemporary: 'oak',
}

const sampleAlt = (theme: ThemeId): string =>
  `Framed sample of ${THEMES[theme].name}: five generations of the fictional Ellison family`

/** Starts a drawing once it scrolls into view. */
function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setSeen(true)
        observer.disconnect()
      }
    }, { threshold: 0.35 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return { ref, seen }
}

export function Landing() {
  return (
    <div className="site">
      <a className="skip" href="#main">Skip to content</a>
      <header className="masthead">
        <a className="wordmark" href="/" onClick={follow('/')}><img src="/art/mark.svg" alt="" />Dynastia</a>
        <nav aria-label="Main">
          <a href="#designs">Designs</a>
          <a href="#how">How it works</a>
          <a href="#price">Price</a>
          <a href="#questions">Questions</a>
        </nav>
        <a className="button masthead__cta" href="/studio" onClick={follow('/studio')}>Create your tree</a>
      </header>

      <main id="main">
        <section className="hero">
          <div className="hero__light" aria-hidden="true" />
          <div className="hero__words">
            <h1>Every family has a story. Give yours a place on the wall.</h1>
            <p className="hero__lede">Transform generations of family history into a beautifully crafted work of art.</p>
            <div className="hero__actions">
              <a className="button" href="/studio" onClick={follow('/studio')}>Create your family tree</a>
              <a className="button button--quiet" href="/studio/sample" onClick={follow('/studio/sample')}>Explore a sample</a>
            </div>
            <p className="hero__assurance">Your family file is opened on your own device. It is never uploaded.</p>
          </div>
          <div className="hero__art">
            <Frame moulding="walnut">
              <img {...art('botanical')} sizes="(max-width: 900px) 92vw, 60vw" width="1800" height="1350" alt={sampleAlt('botanical')} fetchPriority="high" />
            </Frame>
            <p className="caption">Botanical Heritage, 24 × 18 in. The Ellisons are a fictional family.</p>
          </div>
        </section>

        <Closer />
        <Collection />
        <Process />
        <Privacy />
        <Price />
        <Questions />

        <section className="closing">
          <img className="closing__bough" src="/art/bough.svg" alt="" loading="lazy" />
          <div>
            <h2>Begin with the names you know.</h2>
            <p>Three generations or five, complete or full of gaps. Every tree is drawn to suit the family it holds.</p>
            <div className="hero__actions">
              <a className="button" href="/studio" onClick={follow('/studio')}>Create your family tree</a>
              <a className="button button--quiet" href="/studio/sample" onClick={follow('/studio/sample')}>Explore a sample</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <p className="wordmark"><img src="/art/mark.svg" alt="" />Dynastia</p>
        <p>Family trees, made for the wall.</p>
        <nav aria-label="Footer">
          <a href="#designs">Designs</a>
          <a href="#how">How it works</a>
          <a href="#privacy">Privacy</a>
          <a href="#questions">Questions</a>
        </nav>
        <p className="footer__small">Lettering is set in open typefaces published under the SIL Open Font License. <a href="/fonts/licences/cormorantgaramond-OFL.txt">Read a licence</a></p>
      </footer>
    </div>
  )
}

function Closer() {
  return (
    <section className="closer" aria-labelledby="closer-title">
      <figure className="closer__main">
        <img src="/art/detail-oak.webp" width="1400" height="1050" loading="lazy" alt="Close view of the engraved oak trunk, with Margaret Ellison’s name resting where the limbs divide" />
        <figcaption className="caption">Botanical Heritage, the heart of the tree</figcaption>
      </figure>
      <div className="closer__words">
        <h2 id="closer-title">Made to be looked at closely.</h2>
        <p>The bark, the leaves and the gilded borders are original drawings. Each one is arranged around your family, so names rest in clear space and no two trees branch the same way.</p>
        <p>Everything is drawn in pure line, including the lettering. It stays crisp at full size, right up to the glass.</p>
      </div>
      <figure className="closer__side">
        <img src="/art/detail-imperial.webp" width="900" height="1124" loading="lazy" alt="Close view of a burgundy and gold manuscript border with painted vine scrolls" />
        <figcaption className="caption">Imperial Dynasty, painted border</figcaption>
      </figure>
      <figure className="closer__low">
        <img src="/art/detail-evergreen.webp" width="1100" height="733" loading="lazy" alt="Close view of gold names lettered along the curve of a fan on deep green" />
        <figcaption className="caption">Evergreen, lettering set on the curve</figcaption>
      </figure>
    </section>
  )
}

function Collection() {
  const [theme, setTheme] = useState<ThemeId>('imperial')
  const current = THEMES[theme]
  const options = useRef<Array<HTMLButtonElement | null>>([])

  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (index + step + THEME_ORDER.length) % THEME_ORDER.length
    setTheme(THEME_ORDER[next]!)
    options.current[next]?.focus()
  }

  return (
    <section className={`collection collection--${theme}`} id="designs" aria-labelledby="designs-title">
      <div className="collection__index">
        <h2 id="designs-title">Six designs, one family</h2>
        <p>Each has its own composition, lettering and ornament. Choose one to see the same family drawn again.</p>
        <div role="radiogroup" aria-labelledby="designs-title" className="collection__list">
          {THEME_ORDER.map((id, index) => (
            <button
              key={id}
              ref={(element) => { options.current[index] = element }}
              type="button"
              role="radio"
              aria-checked={id === theme}
              tabIndex={id === theme ? 0 : -1}
              onClick={() => setTheme(id)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              <span className="collection__name">{THEMES[id].name}</span>
              <span className="collection__mood">{THEMES[id].mood}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="collection__wall">
        <div className="collection__picture" key={theme}>
          <Frame moulding={MOULDINGS[theme]}>
            <img {...art(theme)} sizes="(max-width: 900px) 92vw, 62vw" width="1800" height="1350" alt={sampleAlt(theme)} />
          </Frame>
        </div>
        <div className="collection__label" aria-live="polite">
          <p>{current.description}</p>
          <a className="link" href={`/studio/sample?design=${theme}`} onClick={follow(`/studio/sample?design=${theme}`)}>Try it in the studio</a>
        </div>
      </div>
      {/* Fetched early so that changing design feels immediate. */}
      <div hidden>{THEME_ORDER.map((id) => <img key={id} src={`/art/${id}-900.webp`} alt="" loading="lazy" />)}</div>
    </section>
  )
}

function Process() {
  const { ref, seen } = useSeen<HTMLDivElement>()
  return (
    <section className="process" id="how" aria-labelledby="how-title">
      <div className="process__head" ref={ref}>
        <h2 id="how-title">From your research to the frame</h2>
        {seen ? <Sprig /> : <div className="sprig" />}
      </div>
      <ol className="process__steps">
        <li>
          <h3>Bring your family file</h3>
          <p>Most family tree programs can save a file ending in <strong>.ged</strong>. Open it here and choose whose ancestors to show. Your original is never changed.</p>
          <ExportGuide />
        </li>
        <li>
          <h3>Choose how it should look</h3>
          <p>Try all six designs with your own names. Adjust the title, colours and lettering, and correct how any name appears.</p>
        </li>
        <li>
          <h3>Print it and hang it</h3>
          <p>Download one page sized for a 24 × 18 in or A2 frame. A local print shop can print it, and both are standard frame sizes.</p>
        </li>
      </ol>
    </section>
  )
}

function Privacy() {
  return (
    <section className="privacy" id="privacy" aria-labelledby="privacy-title">
      <img className="privacy__roots" src="/art/roots.svg" alt="" loading="lazy" />
      <div className="privacy__words">
        <h2 id="privacy-title">Your family stays at home.</h2>
        <p className="privacy__lede">Your file is read and drawn by your own browser. There is no account to open, and nothing about your family is sent to us.</p>
        <dl>
          <div><dt>Living relatives are protected</dt><dd>Anyone without a recorded death appears as “Living” until you choose to print their name.</dd></div>
          <div><dt>Nothing is kept</dt><dd>Close the page and your family is gone from it. You can save a copy to your own computer to return to later.</dd></div>
          <div><dt>Nothing is invented</dt><dd>Missing ancestors stay missing. We never guess a date, a relative or a coat of arms.</dd></div>
        </dl>
      </div>
    </section>
  )
}

function Price() {
  return (
    <section className="price" id="price" aria-labelledby="price-title">
      <div>
        <h2 id="price-title">Free while we finish the studio</h2>
        <p>Every design can be used and downloaded at no cost during this preview. Afterwards we plan to charge once for the artwork. Trying designs with your own family will stay free.</p>
      </div>
      <div className="price__card">
        <p className="price__figure"><span>Today</span>Free</p>
        <p className="price__figure price__figure--later"><span>Planned price</span>C$19, once</p>
        <ul>
          <li>All six designs and their colours</li>
          <li>A print file for 24 × 18 in and A2</li>
          <li>As many changes and downloads as you like</li>
          <li>For personal use and gifts</li>
        </ul>
        <p className="price__note">You receive a file to print. Printing and framing are not included.</p>
      </div>
    </section>
  )
}

const QUESTIONS: Array<[string, string]> = [
  ['What if I only know a few ancestors?', 'That is quite usual. Each design adjusts to the people you have, and a branch with no name ends in leaves, a flower or a star. Three generations already make a handsome picture.'],
  ['Who appears on the tree?', 'One person, their parents, grandparents and so on, up to five generations. Brothers, sisters, husbands and wives are left out, so that the direct line stays clear.'],
  ['Can I correct a name or a date?', 'You can change how any name is printed without altering your file. Dates are printed as they were recorded, so correct those in your family tree program and open the file again.'],
  ['Will accents and long surnames print properly?', 'Names in Latin, Greek and Cyrillic letters are supported, with their accents. Long names are fitted to their place. If a name would print too small, or a letter is unavailable, you are told before you download.'],
  ['How should I have it printed?', 'Ask for 24 × 18 in or A2 landscape on heavy matte or cotton paper, printed at actual size. Please look over a small test print first, as colours vary between printers.'],
  ['Can I use it on a phone or tablet?', 'Yes. A larger screen makes it easier to check every name before printing.'],
]

function Questions() {
  return (
    <section className="questions" id="questions" aria-labelledby="questions-title">
      <h2 id="questions-title">Questions people ask</h2>
      <div>
        {QUESTIONS.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
