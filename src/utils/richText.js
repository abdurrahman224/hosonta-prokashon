const HTML_TAG_REGEX = /<\/?[a-z][\w:-]*(\s[^>]*)?>/i;
const ESCAPED_HTML_REGEX = /&lt;\/?[a-z][\w:-]*(\s[^&]*)?&gt;/i;

const BLOCKED_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'FORM',
  'INPUT',
  'BUTTON',
  'TEXTAREA',
  'SELECT',
  'OPTION',
  'META',
  'LINK',
  'BASE',
  'NOSCRIPT',
]);

const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'SPAN',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'STRIKE',
  'SUB',
  'SUP',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'PRE',
  'CODE',
  'A',
  'DIV',
  'HR',
]);

const SAFE_STYLE_PROPS = new Set([
  'color',
  'background-color',
  'text-align',
  'font-weight',
  'font-style',
  'text-decoration',
]);

export function normalizeRichHtmlInput(raw) {
  const value =
    raw && typeof raw === 'object' ? raw.bn || raw.en || '' : raw || '';
  const text = String(value).trim();
  if (!text) return '';

  if (
    !HTML_TAG_REGEX.test(text) &&
    ESCAPED_HTML_REGEX.test(text) &&
    typeof window !== 'undefined' &&
    typeof DOMParser !== 'undefined'
  ) {
    const decodedDoc = new DOMParser().parseFromString(text, 'text/html');
    return (decodedDoc.body.textContent || '').trim();
  }

  return text;
}

export function hasHtmlContent(raw) {
  return HTML_TAG_REGEX.test(normalizeRichHtmlInput(raw));
}

export function stripRichHtml(raw) {
  const normalized = normalizeRichHtmlInput(raw);
  if (!normalized) return '';
  const textWithBreaks = normalized
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6|blockquote)>/gi, '\n');

  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(textWithBreaks, 'text/html');
    return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  }

  return textWithBreaks
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+\n/g, '\n')
    .trim();
}

function sanitizeInlineStyle(styleValue) {
  if (!styleValue) return '';
  const cleaned = String(styleValue)
    .split(';')
    .map((rule) => rule.trim())
    .filter(Boolean)
    .filter((rule) => {
      const colonIdx = rule.indexOf(':');
      if (colonIdx === -1) return false;
      const prop = rule.slice(0, colonIdx).trim().toLowerCase();
      const val = rule.slice(colonIdx + 1).trim().toLowerCase();
      if (!SAFE_STYLE_PROPS.has(prop)) return false;
      if (!val || /url\s*\(|expression\s*\(|javascript:/i.test(val)) return false;
      return true;
    })
    .join('; ');
  return cleaned;
}

function sanitizeNodeTree(parent, doc) {
  const children = Array.from(parent.childNodes);

  for (const child of children) {
    if (child.nodeType === 3) continue; // Text node
    if (child.nodeType !== 1) {
      parent.removeChild(child);
      continue;
    }

    const tagName = child.tagName.toUpperCase();

    if (BLOCKED_TAGS.has(tagName) || child.classList?.contains('ql-ui')) {
      parent.removeChild(child);
      continue;
    }

    sanitizeNodeTree(child, doc);

    if (!ALLOWED_TAGS.has(tagName)) {
      const fragment = doc.createDocumentFragment();
      while (child.firstChild) {
        fragment.appendChild(child.firstChild);
      }
      parent.replaceChild(fragment, child);
      continue;
    }

    const attrs = Array.from(child.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();

      if (name === 'class') {
        const safeClasses = attr.value
          .split(/\s+/)
          .filter((cls) => /^ql-(align|indent|direction|size|font)-[\w-]+$/.test(cls));
        if (safeClasses.length > 0) {
          child.setAttribute('class', safeClasses.join(' '));
        } else {
          child.removeAttribute('class');
        }
        continue;
      }

      if (name === 'style') {
        const safeStyle = sanitizeInlineStyle(attr.value);
        if (safeStyle) {
          child.setAttribute('style', safeStyle);
        } else {
          child.removeAttribute('style');
        }
        continue;
      }

      if (name === 'data-list' && tagName === 'LI') {
        const listType = attr.value.toLowerCase();
        if (listType !== 'bullet' && listType !== 'ordered') {
          child.removeAttribute('data-list');
        }
        continue;
      }

      if (name === 'href' && tagName === 'A') {
        const href = attr.value.trim();
        if (/^(https?:\/\/|mailto:|tel:|\/)/i.test(href)) {
          child.setAttribute('href', href);
          if (/^https?:\/\//i.test(href)) {
            child.setAttribute('target', '_blank');
            child.setAttribute('rel', 'noopener noreferrer');
          }
        } else {
          child.removeAttribute('href');
        }
        continue;
      }

      if ((name === 'target' || name === 'rel') && tagName === 'A') {
        continue;
      }

      child.removeAttribute(attr.name);
    }
  }
}

export function sanitizeRichHtml(raw) {
  const normalized = normalizeRichHtmlInput(raw);
  if (!normalized) return '';
  if (!stripRichHtml(normalized)) return '';

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return normalized;
  }

  const doc = new DOMParser().parseFromString(normalized, 'text/html');
  sanitizeNodeTree(doc.body, doc);
  return doc.body.innerHTML;
}
