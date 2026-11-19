// Mini renderer Markdown per il testo della risposta: l'HTML viene sempre
// escapato prima, quindi il risultato e' sicuro per v-html.
const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]);

const inline = (text) =>
  escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
    );

const BULLET = /^\s*[-*]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;
const HEADING = /^#{1,6}\s+/;

const lineType = (line) => {
  if (line.trim() === '') return 'blank';
  if (BULLET.test(line)) return 'ul';
  if (NUMBER.test(line)) return 'ol';
  if (HEADING.test(line)) return 'h';
  return 'p';
};

const INDENTED = /^(\s{2,}|\t)\S/;
const isList = (type) => type === 'ul' || type === 'ol';

// righe consecutive dello stesso tipo -> un blocco; riga vuota chiude il blocco,
// tranne nelle liste: voci separate da righe vuote restano nella stessa lista
// e le righe indentate sotto una voce ne sono la continuazione
const toBlocks = (lines) => {
  const blocks = [];
  let last = null;
  let blank = false;

  lines.forEach((line) => {
    const type = lineType(line);
    if (type === 'blank') {
      blank = true;
      return;
    }
    if (isList(type) && last && last.type === type) {
      last.items.push({ line, extra: [] });
    } else if (
      isList(last && last.type) &&
      INDENTED.test(line) &&
      !isList(type)
    ) {
      last.items[last.items.length - 1].extra.push(line.trim());
    } else if (type === 'p' && last && last.type === 'p' && !blank) {
      last.lines.push(line);
    } else {
      last = isList(type)
        ? { type, items: [{ line, extra: [] }] }
        : { type, lines: [line] };
      blocks.push(last);
    }
    blank = false;
  });
  return blocks;
};

const items = (list, marker) =>
  list
    .map(({ line, extra }) => {
      const parts = [line.replace(marker, ''), ...extra];
      return `<li>${parts.map(inline).join('<br>')}</li>`;
    })
    .join('');

const startAttr = (first) => {
  const n = parseInt(first.match(/\d+/)[0], 10);
  return n > 1 ? ` start="${n}"` : '';
};

const RENDER = {
  ul: ({ items: list }) => `<ul>${items(list, BULLET)}</ul>`,
  ol: ({ items: list }) =>
    `<ol${startAttr(list[0].line)}>${items(list, NUMBER)}</ol>`,
  h: ({ lines }) =>
    `<p><strong>${inline(lines[0].replace(HEADING, ''))}</strong></p>`,
  p: ({ lines }) => `<p>${lines.map(inline).join('<br>')}</p>`,
};

export const renderMarkdown = (text) =>
  toBlocks(`${text || ''}`.trim().split(/\r?\n/))
    .map((block) => RENDER[block.type](block))
    .join('');
