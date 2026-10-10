/**
 * Small helpers for the rich text product description.
 *
 * The description is stored as sanitised HTML (see the backend sanitizer), so
 * these helpers strip markup to answer "is there any real content?" without
 * pulling in a DOM parser.
 */

const TAG_PATTERN = /<[^>]*>/g
const BREAK_PATTERN = /<br\s*\/?>/gi

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
}

export function htmlToPlainText(html: string | null | undefined): string {
  if (!html) return ''

  return html
    .replace(BREAK_PATTERN, ' ')
    .replace(TAG_PATTERN, ' ')
    .replace(/&[a-z#0-9]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * False for empty markup such as `<p></p>`, `&nbsp;` or whitespace, so an
 * empty editor cannot be mistaken for a filled-in description.
 */
export function hasRichTextContent(html: string | null | undefined): boolean {
  return htmlToPlainText(html) !== ''
}