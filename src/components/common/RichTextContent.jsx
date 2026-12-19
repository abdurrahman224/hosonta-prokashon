import {
  hasHtmlContent,
  normalizeRichHtmlInput,
  sanitizeRichHtml,
  stripRichHtml,
} from '../../utils/richText'

function RichTextContent({ content, className = '', emptyFallback = null }) {
  const normalized = normalizeRichHtmlInput(content)
  const plainText = stripRichHtml(normalized)

  if (!plainText) {
    return emptyFallback
  }

  if (hasHtmlContent(normalized)) {
    const safeHtml = sanitizeRichHtml(normalized)
    return (
      <div
        className={`rich-description ${className}`.trim()}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    )
  }

  return (
    <div className={`whitespace-pre-line ${className}`.trim()}>
      {normalized}
    </div>
  )
}

export default RichTextContent
