import type { ReactNode } from 'react'

export type Moulding = 'walnut' | 'oak' | 'black' | 'gilt'

export function Frame({ moulding = 'walnut', children }: { moulding?: Moulding; children: ReactNode }) {
  return (
    <div className={`frame frame--${moulding}`}>
      <div className="frame__body">
        <div className="frame__art">{children}</div>
        <span className="frame__rail frame__rail--top" />
        <span className="frame__rail frame__rail--left" />
        <span className="frame__rail frame__rail--right" />
        <span className="frame__rail frame__rail--bottom" />
      </div>
    </div>
  )
}
