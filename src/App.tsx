import { lazy, Suspense } from 'react'
import { Landing } from './site/Landing.tsx'
import { usePath } from './ui/route.ts'

const Studio = lazy(() => import('./studio/Studio.tsx'))

export default function App() {
  const path = usePath()
  if (path.startsWith('/studio')) {
    return (
      <Suspense fallback={<div className="studio-loading" role="status">Opening the studio…</div>}>
        <Studio key={path} sample={path === '/studio/sample'} />
      </Suspense>
    )
  }
  return <Landing />
}
