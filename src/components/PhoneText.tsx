import { splitPhoneNumbers } from '../utils/phone'

/**
 * Text in which every phone number can be tapped to call. The padding makes the number easier to
 * tap without moving the lines around it.
 */
export function PhoneText({ children }: { children: string }) {
  return splitPhoneNumbers(children).map((part, i) =>
    part.tel ? (
      <a
        key={i}
        href={`tel:${part.tel}`}
        className="whitespace-nowrap py-3 font-semibold tabular-nums text-navy-700 underline underline-offset-4"
      >
        {part.text}
      </a>
    ) : (
      part.text
    ),
  )
}
