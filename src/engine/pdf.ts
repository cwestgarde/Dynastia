import { PDFDocument } from '@cantoo/pdf-lib'
import fontkit from '@cantoo/fontkit'
import type { Scene } from './scene.ts'

const number = (value: number): string => String(Math.round(value * 1000) / 1000)

function colour(hex: string): string {
  return [1, 3, 5].map((i) => number(Number.parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ')
}

/**
 * Write the scene as one vector page. Lettering is drawn from the same outlines
 * the screen uses, so the print cannot differ from the preview. Invisible words
 * sit beneath it to keep the file searchable and readable aloud.
 */
export async function renderPdf(scene: Scene, textFont: Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  // Neutral metadata: a file name or a family name should never leak from here.
  pdf.setTitle('Family tree')
  pdf.setAuthor('')
  pdf.setSubject('')
  pdf.setKeywords([])
  pdf.setCreator('Dynastia')
  pdf.setProducer('Dynastia')
  pdf.setLanguage('en')

  const page = pdf.addPage([scene.width, scene.height])
  const font = await pdf.embedFont(textFont, { subset: true })
  const key = page.node.newFontDictionary('Text', font.ref)
  const out: string[] = ['q 1 J 1 j']

  for (const command of scene.commands) {
    if (command.type === 'text') {
      const natural = font.widthOfTextAtSize(command.text, command.size)
      const stretch = natural > 0 ? command.width / natural : 1
      const cos = Math.cos(-command.angle)
      const sin = Math.sin(-command.angle)
      const matrix = [cos * stretch, sin * stretch, -sin, cos, command.x, scene.height - command.y]
      out.push(
        `BT 3 Tr ${key.toString()} ${number(command.size)} Tf ${matrix.map(number).join(' ')} Tm ${font.encodeText(command.text).toString()} Tj ET`,
      )
    }
    const stroke = command.type === 'path' ? command.stroke : undefined
    if (command.fill) out.push(`${colour(command.fill)} rg`)
    if (stroke) {
      out.push(`${colour(stroke)} RG ${number((command.type === 'path' && command.strokeWidth) || 1)} w`)
    }
    out.push(command.ink.toPdf(scene.height), command.fill && stroke ? 'B' : stroke ? 'S' : 'f')
  }
  out.push('Q')

  const stream = pdf.context.register(pdf.context.flateStream(out.join('\n')))
  page.node.addContentStream(stream)
  return pdf.save()
}
