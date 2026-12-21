/**
 * Study rich text: texts researchers write in the Research Studio editor (consent, study
 * description, questions, messages…) and the app shows on screen and in the consent PDF.
 *
 * Both apps parse a stored value the same way:
 * 1. `storedRichTextToHTML` turns the stored value into HTML.
 * 2. TipTap parses that HTML with a schema that holds exactly `RICH_TEXT_NODES` and
 *    `RICH_TEXT_MARKS`, using `RICH_TEXT_PARSE_OPTIONS`. Formatting outside the schema becomes
 *    plain text; text is never lost.
 *
 * Step 2 stays in the apps because they use different TipTap major versions. Each app checks its
 * schema against the lists below and runs `RICH_TEXT_CONFORMANCE_CASES`, so the editor and the
 * app keep showing the same document.
 */

/** The nodes a researcher can create with a toolbar button, and nothing else. */
export const RICH_TEXT_NODES = [
  'doc',
  'paragraph',
  'text',
  'hardBreak',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
] as const;

/** The marks a researcher can apply with a toolbar button, and nothing else. */
export const RICH_TEXT_MARKS = ['bold', 'italic', 'link'] as const;

/**
 * The heading levels the apps read. Other levels become paragraphs.
 * The editor creates only `RICH_TEXT_A11Y_HEADING_LEVEL`. H1 comes from texts written before; it
 * stays H1 in the HTML and every app shows it exactly like H2.
 */
export const RICH_TEXT_HEADING_LEVELS = [1, 2] as const;

/**
 * The heading level the toolbar creates (also shortcuts, `# ` and pasted HTML): H2 instead of H1
 * for a11y reasons, because H1 would break the flow.
 */
export const RICH_TEXT_A11Y_HEADING_LEVEL = 2;

/** TipTap parse options: keep every space, as the editor shows it. */
export const RICH_TEXT_PARSE_OPTIONS = {
  preserveWhitespace: 'full' as const,
};

/** `<hr>` displays as dashes, as it is not an allowed element in Research Studio. */
export const HORIZONTAL_RULE_AS_TEXT = '<p>---</p>';

/**
 * Turns a stored rich text value into HTML. Stored values are HTML (current), a stringified
 * TipTap JSON document (studies saved before Research Studio v1.10.0) or plain text.
 * Newlines become line breaks and horizontal rules become the text `---`.
 * Never throws: TipTap JSON with a broken shape is shown as its text, unstyled.
 */
export const storedRichTextToHTML = (value: string): string => {
  const parsed = parseJSON(value);
  if (isTipTapJSONNode(parsed)) {
    try {
      return tipTapJSONToHTML(parsed);
    } catch {
      return unstyledTextToHTML(parsed);
    }
  }
  return horizontalRulesToText(newlinesToBreaks(typeof parsed === 'string' ? parsed : value));
};

/** Replaces every `<hr>` with the text `---`. Also used for pasted HTML in the editor. */
export const horizontalRulesToText = (html: string): string =>
  html.replace(/<hr\b[^>]*>/gi, HORIZONTAL_RULE_AS_TEXT);

/** Keeps the line breaks of `<pre>` blocks (pasted code), which become plain paragraphs. */
export const preserveLineBreaksInPre = (html: string): string =>
  html.replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, (pre) => newlinesToBreaks(pre));

/**
 * Stored values and the HTML both apps must show for them, after TipTap parsed
 * `storedRichTextToHTML(stored)` with the study schema and serialized it again (`getHTML` /
 * `generateHTML`). Run them in each app's tests.
 */
export const RICH_TEXT_CONFORMANCE_CASES: readonly RichTextConformanceCase[] = [
  {
    name: 'keeps supported formatting',
    stored:
      '<h2>Title</h2><p><strong>b</strong> <em>i</em> <a target="_blank" rel="noopener noreferrer nofollow" href="https://x.org">l</a><br>next</p>' +
      '<ul><li><p>one</p></li></ul><ol start="3"><li><p>three</p></li></ol>',
    expected:
      '<h2>Title</h2><p><strong>b</strong> <em>i</em> <a target="_blank" rel="noopener noreferrer nofollow" href="https://x.org">l</a><br>next</p>' +
      '<ul><li><p>one</p></li></ul><ol start="3"><li><p>three</p></li></ol>',
  },
  {
    name: 'keeps several spaces',
    stored: '<p>A   B</p>',
    expected: '<p>A   B</p>',
  },
  {
    name: 'turns underline, strike and inline code into plain text',
    stored: '<p><u>u</u> <s>s</s> <code>c</code></p>',
    expected: '<p>u s c</p>',
  },
  {
    name: 'turns a code block into a paragraph, keeping its line breaks',
    stored: '<pre><code>line 1\nline 2</code></pre>',
    expected: '<p>line 1<br>line 2</p>',
  },
  {
    name: 'turns a blockquote into a paragraph',
    stored: '<blockquote><p>quote</p></blockquote>',
    expected: '<p>quote</p>',
  },
  {
    name: 'keeps a horizontal rule as the text ---',
    stored: '<p>a</p><hr><p>b</p>',
    expected: '<p>a</p><p>---</p><p>b</p>',
  },
  {
    name: 'keeps an H1 from texts written before as H1',
    stored: '<h1>one</h1><h2>two</h2>',
    expected: '<h1>one</h1><h2>two</h2>',
  },
  {
    name: 'turns headings other than H1 and H2 into paragraphs',
    stored: '<h3>three</h3><h6>six</h6>',
    expected: '<p>three</p><p>six</p>',
  },
  {
    name: 'drops text alignment',
    stored: '<p style="text-align: center">centred</p>',
    expected: '<p>centred</p>',
  },
  {
    name: 'turns newlines in plain text into line breaks',
    stored: 'line 1\nline 2',
    expected: '<p>line 1<br>line 2</p>',
  },
  {
    name: 'keeps the text of legacy TipTap JSON with unsupported formatting',
    stored: JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'under', marks: [{ type: 'underline' }, { type: 'bold' }] },
            { type: 'text', text: ' <tag>', marks: [{ type: 'textStyle', attrs: { color: 'red' } }] },
          ],
        },
        { type: 'codeBlock', content: [{ type: 'text', text: 'a\nb' }] },
        { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'q' }] }] },
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'h1' }] },
        { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'h3' }] },
        { type: 'horizontalRule' },
        { type: 'unknownNode', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'kept' }] }] },
      ],
    }),
    expected:
      '<p><strong>under</strong> &lt;tag&gt;</p><p>a<br>b</p><p>q</p><h1>h1</h1><p>h3</p><p>---</p><p>kept</p>',
  },
  {
    name: 'shows legacy TipTap JSON with a broken shape as its text, unstyled',
    stored: JSON.stringify({
      type: 'doc',
      content: [
        null,
        { type: 'paragraph', content: [{ type: 'text', text: 'bold', marks: [null, { type: 'bold' }] }] },
        { type: 'paragraph', content: 'plain' },
      ],
    }),
    expected: '<p>bold</p><p>plain</p>',
  },
  {
    name: 'drops script and image tags',
    stored: '<p>a<script>alert(1)</script><img src="x"></p>',
    expected: '<p>a</p>',
  },
];

export interface RichTextConformanceCase {
  name: string;
  stored: string;
  expected: string;
}

interface TipTapJSONMark {
  type: string;
  attrs?: Record<string, unknown>;
}

interface TipTapJSONNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: TipTapJSONMark[];
  content?: TipTapJSONNode[];
}

const newlinesToBreaks = (html: string): string => html.replace(/(\r\n|\r|\n)/g, '<br>');

const parseJSON = (value: string): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
};

const isTipTapJSONNode = (value: unknown): value is TipTapJSONNode =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  typeof (value as TipTapJSONNode).type === 'string';

/**
 * Line of defense for TipTap JSON with a broken shape (e.g. `content` that is not a list, `null`
 * nodes or marks): keeps every text it can find, without formatting, one paragraph per block.
 */
const unstyledTextToHTML = (value: unknown): string => {
  const paragraphs: string[] = [];
  let line = '';
  const walk = (item: unknown): void => {
    if (Array.isArray(item)) {
      item.forEach(walk);
      return;
    }
    if (typeof item !== 'object' || item === null) {
      return;
    }
    const node = item as Record<string, unknown>;
    if (node.text !== undefined && node.text !== null) {
      line += String(node.text);
    }
    if (typeof node.content === 'string') {
      line += node.content;
    } else {
      walk(node.content);
    }
    if (node.type !== 'text' && line !== '') {
      paragraphs.push(line);
      line = '';
    }
  };
  walk(value);
  if (line !== '') {
    paragraphs.push(line);
  }
  return paragraphs.map((text) => `<p>${newlinesToBreaks(escapeHTML(text))}</p>`).join('');
};

const escapeHTML = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Underline, strike and inline code are kept for questionnaire text (see question-text.ts).
// The study schema still turns them into plain text.
const MARK_TAGS: Record<string, string> = {
  bold: 'strong',
  italic: 'em',
  underline: 'u',
  strike: 's',
  code: 'code',
};

const BLOCK_TAGS: Record<string, string> = {
  paragraph: 'p',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
  blockquote: 'blockquote',
  codeBlock: 'pre',
};

const markToHTML = (mark: TipTapJSONMark, inner: string): string => {
  if (mark.type === 'link' && typeof mark.attrs?.href === 'string') {
    return `<a href="${escapeHTML(mark.attrs.href)}">${inner}</a>`;
  }
  const tag = MARK_TAGS[mark.type];
  return tag ? `<${tag}>${inner}</${tag}>` : inner;
};

/**
 * Serializes any TipTap JSON, including node and mark types the schema doesn't know, without
 * losing text. Unknown marks keep their text; unknown nodes keep their children. The schema
 * parser then turns everything outside the allow-list into plain paragraphs.
 */
const tipTapJSONToHTML = (node: TipTapJSONNode): string => {
  if (node.type === 'text') {
    const text = newlinesToBreaks(escapeHTML(String(node.text ?? '')));
    return (node.marks ?? []).reduce((inner, mark) => markToHTML(mark, inner), text);
  }

  const children = (node.content ?? []).map(tipTapJSONToHTML).join('');
  switch (node.type) {
    case 'doc':
      return children;
    case 'hardBreak':
      return '<br>';
    case 'horizontalRule':
      return HORIZONTAL_RULE_AS_TEXT;
    case 'heading': {
      const level = Math.min(Math.max(Number(node.attrs?.level) || 1, 1), 6);
      return `<h${level}>${children}</h${level}>`;
    }
    case 'orderedList': {
      const start = Number(node.attrs?.start);
      return Number.isFinite(start) && start !== 1
        ? `<ol start="${start}">${children}</ol>`
        : `<ol>${children}</ol>`;
    }
    default: {
      const tag = BLOCK_TAGS[node.type] ?? 'div';
      return `<${tag}>${children}</${tag}>`;
    }
  }
};
