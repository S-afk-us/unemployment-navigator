export interface TextPart {
  text: string
  /** Set when this part is a phone number, ready to follow "tel:". */
  tel?: string
}

const US_PHONE_NUMBER = /\b(?:1-)?\d{3}-\d{3}-\d{4}\b/g

/** Splits text around the US phone numbers in it, so each number can be made tappable. */
export function splitPhoneNumbers(text: string): TextPart[] {
  const parts: TextPart[] = []
  let end = 0
  for (const match of text.matchAll(US_PHONE_NUMBER)) {
    const [number] = match
    if (match.index > end) parts.push({ text: text.slice(end, match.index) })
    parts.push({ text: number, tel: `+1${number.replace(/\D/g, '').slice(-10)}` })
    end = match.index + number.length
  }
  if (end < text.length) parts.push({ text: text.slice(end) })
  return parts
}
