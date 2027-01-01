import sprig from '../assets/sprig.svg?raw'

/** The oak sprig divider. It grows leaf by leaf when it first appears. */
export function Sprig({ className = '' }: { className?: string }) {
  // The markup is our own build-time artwork, never anything a visitor supplies.
  return <div className={`sprig ${className}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: sprig }} />
}
