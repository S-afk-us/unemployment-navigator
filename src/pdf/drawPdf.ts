import { jsPDF } from 'jspdf'
import { toPdfText } from './pdfText'
import type { Block } from './planDocument'

// US Letter, measured in points (72 to an inch).
const PAGE = { width: 612, height: 792, margin: 48 }
const BOTTOM = PAGE.height - 60
const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2
const INSET = 20
const LABEL_WIDTH = 170
const LINE_HEIGHT = 1.35

const NAVY = '#0F1F35'
const BODY = '#334155'
const LINK = '#1E3A5F'

interface Style {
  size: number
  isBold?: boolean
  color: string
  /** Space above. */
  gap: number
  /** Room that has to be left below, so a heading never ends a page. */
  keep?: number
}

const STYLES = {
  title: { size: 20, isBold: true, color: NAVY, gap: 0 },
  section: { size: 15, isBold: true, color: NAVY, gap: 22, keep: 70 },
  group: { size: 12, isBold: true, color: NAVY, gap: 14, keep: 50 },
  item: { size: 10.5, isBold: true, color: NAVY, gap: 9, keep: 30 },
  check: { size: 10.5, isBold: true, color: NAVY, gap: 11, keep: 60 },
  strong: { size: 10, isBold: true, color: NAVY, gap: 3 },
  text: { size: 10, color: BODY, gap: 4 },
  lead: { size: 10, color: BODY, gap: 4, keep: 72 },
  small: { size: 9, color: BODY, gap: 4 },
  link: { size: 10, color: LINK, gap: 4 },
} satisfies Record<string, Style>

const HEADINGS = new Set<Block['kind']>(['title', 'section', 'group', 'item'])

/** Lays the plan out on pages and returns the PDF file as base64 text. */
export function drawPdf(blocks: Block[]): string {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  doc.setProperties({ title: 'ClaimPath plan', creator: 'ClaimPath' })
  doc.setLanguage('en-US')

  let y = PAGE.margin
  /** Text under a checkbox lines up with the words beside it. */
  let inset = 0

  const makeRoom = (height: number) => {
    if (y + height <= BOTTOM) return
    doc.addPage()
    y = PAGE.margin
  }

  const applyStyle = (style: Style) => {
    doc.setFont('helvetica', style.isBold ? 'bold' : 'normal')
    doc.setFontSize(style.size)
    doc.setTextColor(style.color)
  }

  const wrap = (text: string, width: number): string[] => doc.splitTextToSize(toPdfText(text), width)

  /** Writes wrapped text, moving to a new page between lines if it has to. */
  const write = (
    text: string,
    style: Style,
    { x = PAGE.margin + inset, width = CONTENT_WIDTH - inset, url = '' } = {},
  ) => {
    applyStyle(style)
    const lineHeight = style.size * LINE_HEIGHT
    const lines = wrap(text, width)
    // Short passages stay in one piece.
    if (lines.length <= 5) makeRoom(lines.length * lineHeight)
    for (const line of lines) {
      makeRoom(lineHeight)
      // A new page keeps the text settings, so there's no need to set them again.
      doc.text(line, x, y + style.size)
      if (url) {
        const lineWidth = doc.getTextWidth(line)
        doc.setDrawColor(LINK).setLineWidth(0.5).line(x, y + style.size + 1.5, x + lineWidth, y + style.size + 1.5)
        doc.link(x, y, lineWidth, lineHeight, { url })
      }
      y += lineHeight
    }
  }

  const startBlock = (style: Style) => {
    y += y === PAGE.margin ? 0 : style.gap
    makeRoom(style.size * LINE_HEIGHT + (style.keep ?? 0))
  }

  const drawCheckbox = (isDone: boolean) => {
    const size = 9
    const top = y + 1.5
    const left = PAGE.margin
    doc.setDrawColor(NAVY).setLineWidth(0.8).rect(left, top, size, size)
    if (!isDone) return
    doc.setLineWidth(1.4)
    doc.line(left + 2, top + 4.8, left + 4, top + 7)
    doc.line(left + 4, top + 7, left + 7.4, top + 2.4)
  }

  const drawFact = (label: string, value: string) => {
    const style = { ...STYLES.text, gap: 5 }
    startBlock(style)
    applyStyle(style)
    const labelLines = wrap(label, LABEL_WIDTH - 12).length
    const valueWidth = CONTENT_WIDTH - LABEL_WIDTH
    applyStyle({ ...style, isBold: true })
    const valueLines = wrap(value, valueWidth).length
    const height = Math.max(labelLines, valueLines) * style.size * LINE_HEIGHT
    makeRoom(height)
    const top = y
    write(label, style, { x: PAGE.margin, width: LABEL_WIDTH - 12 })
    y = top
    write(value, { ...style, color: NAVY, isBold: valueLines <= 2 }, {
      x: PAGE.margin + LABEL_WIDTH,
      width: valueWidth,
    })
    y = top + height
  }

  const drawCallLog = (reminder: string) => {
    const columns = ['Date / time', 'Who you spoke to', 'Ticket number / what they said']
    const columnWidth = CONTENT_WIDTH / columns.length
    const rowHeights = [20, 44, 44, 44, 44]
    const tableHeight = rowHeights.reduce((sum, height) => sum + height, 0)
    inset = 0
    // The heading and reminder stay on the same page as the table.
    startBlock({ ...STYLES.group, keep: tableHeight + 60 })
    write('Call log', STYLES.group)
    y += STYLES.text.gap
    write(reminder, STYLES.text)
    y += 8
    applyStyle({ ...STYLES.small, isBold: true })
    doc.setDrawColor('#94A3B8').setLineWidth(0.6)
    rowHeights.forEach((height, row) => {
      columns.forEach((column, i) => {
        const x = PAGE.margin + i * columnWidth
        doc.rect(x, y, columnWidth, height)
        if (row === 0) doc.text(column, x + 6, y + 13)
      })
      y += height
    })
  }

  for (const block of blocks) {
    switch (block.kind) {
      case 'callLog':
        drawCallLog(block.text)
        break
      case 'fact':
        inset = 0
        drawFact(block.label, block.value)
        break
      case 'list':
        startBlock(STYLES.text)
        block.items.forEach((item, i) => {
          const marker = block.isNumbered ? `${i + 1}.` : '•'
          const width = CONTENT_WIDTH - inset - INSET
          applyStyle(STYLES.text)
          // The number and its words have to land on the same page.
          makeRoom(Math.min(wrap(item, width).length, 5) * STYLES.text.size * LINE_HEIGHT)
          doc.text(marker, PAGE.margin + inset + 4, y + STYLES.text.size)
          write(item, STYLES.text, { x: PAGE.margin + inset + INSET, width })
          y += 2
        })
        break
      case 'check':
        inset = INSET
        startBlock(STYLES.check)
        drawCheckbox(block.isDone)
        write(block.text, STYLES.check)
        break
      default:
        if (HEADINGS.has(block.kind)) inset = 0
        startBlock(STYLES[block.kind])
        write(block.text, STYLES[block.kind], { url: block.kind === 'link' ? block.url : '' })
    }
  }

  const pageCount = doc.getNumberOfPages()
  applyStyle(STYLES.small)
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page)
    doc.text('ClaimPath. Independent guide, not a government agency.', PAGE.margin, PAGE.height - 32)
    doc.text(`Page ${page} of ${pageCount}`, PAGE.width - PAGE.margin, PAGE.height - 32, {
      align: 'right',
    })
  }

  return doc.output('datauristring').split('base64,')[1]
}
