/** The characters a PDF's built-in fonts can show (Windows-1252). */
const UNSUPPORTED = /[^\n\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/

/** Letters that don't split into a plain letter and an accent. */
const PLAIN_LETTERS: Record<string, string> = { Đ: 'D', đ: 'd', Ł: 'L', ł: 'l', ı: 'i' }

export function canShowInPdf(text: string): boolean {
  return !UNSUPPORTED.test(text)
}

/** Drops accents the fonts don't have, so "Nguyễn" becomes "Nguyen". Keeps the ones they do. */
export function toPdfText(text: string): string {
  return Array.from(text.normalize('NFC'), (char) =>
    canShowInPdf(char)
      ? char
      : (PLAIN_LETTERS[char] ?? char.normalize('NFD').replace(/\p{Mark}/gu, '')),
  ).join('')
}
