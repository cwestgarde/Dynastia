import type { ThemeId } from '../themes.ts'
import { botanical } from './botanical.ts'
import { celestial } from './celestial.ts'
import { contemporary } from './contemporary.ts'
import type { Canvas } from './context.ts'
import { evergreen } from './evergreen.ts'
import { imperial } from './imperial.ts'
import { victorian } from './victorian.ts'

export const COMPOSITIONS: Record<ThemeId, (canvas: Canvas) => void> = {
  botanical,
  imperial,
  evergreen,
  victorian,
  celestial,
  contemporary,
}
