import { storedRichTextToHTML } from './rich-text';

/**
 * Questionnaire text: the text of questions, groups and items, shown as HTML in Research Studio
 * and the app.
 *
 * Unlike study rich text (`rich-text.ts`), it keeps the formatting it was authored with, such as
 * underline: questionnaires like EQ-5D-5L come as files whose wording must look as published.
 * Both apps follow the same limits:
 * - Tags in `QUESTION_TEXT_DROPPED_TAGS` are dropped with their content.
 * - Inline `style` has no effect.
 * - Only links matching `QUESTION_TEXT_LINK` open.
 * - Scripts never run.
 *
 * The apps enforce the limits with their own renderer and run `QUESTION_TEXT_CONFORMANCE_CASES`
 * against it.
 */

/** Dropped with their content: media and embeds that load remote resources, and form controls. */
export const QUESTION_TEXT_DROPPED_TAGS = [
  'img',
  'picture',
  'video',
  'audio',
  'source',
  'track',
  'iframe',
  'object',
  'embed',
  'svg',
  'canvas',
  'form',
  'input',
  'button',
  'select',
  'textarea',
] as const;

/** The links that open: web, email and phone. Deep links into this or other apps don't. */
export const QUESTION_TEXT_LINK = /^(?:https?|mailto|tel):/i;

/** Whether a link in question text may be opened. Surrounding whitespace is ignored. */
export const isQuestionTextLink = (href: string): boolean => QUESTION_TEXT_LINK.test(href.trim());

/** How a question text was stored. */
export type QuestionTextSource = 'tiptap' | 'html' | 'plain';

export interface QuestionTextHTML {
  html: string;
  source: QuestionTextSource;
}

const HTML_TAG = /<\/?[a-z][a-z0-9]*(?:\s[^>]*)?\/?>/i;

/**
 * Turns a stored question text into HTML. The HTML is not sanitized: the apps' renderers apply
 * the limits.
 * - TipTap JSON (questionnaires saved before Research Studio v1.10.0) is serialized.
 * - HTML is returned unchanged. Text like `I feel <answer>` counts as HTML.
 * - Plain text is escaped and its line breaks become `<br>`.
 */
export const questionTextToHTML = (text: string): QuestionTextHTML => {
  if (isTipTapDocument(text)) {
    return { html: storedRichTextToHTML(text), source: 'tiptap' };
  }
  if (HTML_TAG.test(text)) {
    return { html: text, source: 'html' };
  }
  return { html: escapeHTML(text).replace(/\r\n|\r|\n/g, '<br>'), source: 'plain' };
};

/**
 * Adds inline HTML at the end of the last line of a question text, inside its last block, so it
 * doesn't start a new line after `</p>`. `trailing` is always added. `requiredMark` follows it,
 * unless the text was authored as HTML: those authors add their own mark.
 */
export const appendToLastLine = (
  { html, source }: QuestionTextHTML,
  { trailing = '', requiredMark = '' }: { trailing?: string; requiredMark?: string } = {}
): string => appendInline(html, trailing + (source === 'html' ? '' : requiredMark));

/**
 * Question texts and what a participant sees for them. Each app renders `text` with its real
 * question text component and checks every field. For every case it also checks that no inline
 * style and no element of `QUESTION_TEXT_DROPPED_TAGS` reaches the screen.
 */
export const QUESTION_TEXT_CONFORMANCE_CASES: readonly QuestionTextConformanceCase[] = [
  {
    name: 'shows formatted text',
    text: '<p>How is your <strong>health</strong> <em>today</em>?</p>',
    visibleText: 'How is your health today?',
  },
  {
    name: 'keeps underline',
    text: '<p>Over the <u>last 2 weeks</u></p>',
    visibleText: 'Over the last 2 weeks',
    underlined: ['last 2 weeks'],
  },
  {
    name: 'drops media and embeds with their content',
    text:
      '<p>Before <img src="https://tracker.example/pixel.gif" alt="pixel"> after</p>' +
      '<video src="https://x.example/v.mp4"><p>video</p></video>' +
      '<iframe src="https://x.example"></iframe><svg><text>svg</text></svg>',
    visibleText: 'Before after',
  },
  {
    name: 'drops form controls with their content',
    text: '<p>Pick one</p><form><button>Send</button><select><option>x</option></select></form>',
    visibleText: 'Pick one',
  },
  {
    name: 'shows text with inline style unstyled',
    text: '<p><span style="color: #ffffff; font-size: 1px">Hidden</span> text</p>',
    visibleText: 'Hidden text',
  },
  {
    name: 'opens only web, email and phone links',
    text:
      '<p><a href="https://example.com/info">web</a> <a href="http://example.com">http</a>' +
      ' <a href="mailto:a@b.c">mail</a> <a href="tel:+4930123">phone</a>' +
      ' <a href="  https://example.com/spaced ">spaced</a>' +
      ' <a href="javascript:alert(1)">script</a> <a href="care.data4life.collect://reset">deep</a>' +
      ' <a href="intent://scan#Intent;end">intent</a> <a href="sms:+4930123">sms</a>' +
      ' <a href="example.com">relative</a></p>',
    visibleText: 'web http mail phone spaced script deep intent sms relative',
    links: [
      { text: 'web', opens: 'https://example.com/info' },
      { text: 'http', opens: 'http://example.com' },
      { text: 'mail', opens: 'mailto:a@b.c' },
      { text: 'phone', opens: 'tel:+4930123' },
      { text: 'spaced', opens: 'https://example.com/spaced' },
      { text: 'script', opens: null },
      { text: 'deep', opens: null },
      { text: 'intent', opens: null },
      { text: 'sms', opens: null },
      { text: 'relative', opens: null },
    ],
  },
  {
    name: 'shows TipTap JSON with its formatting and links',
    text: JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Over the ' },
            { type: 'text', text: 'last 2 weeks', marks: [{ type: 'underline' }, { type: 'bold' }] },
            { type: 'text', text: ' see ' },
            { type: 'text', text: 'web', marks: [{ type: 'link', attrs: { href: 'https://example.com' } }] },
            { type: 'text', text: ' or ' },
            {
              type: 'text',
              text: 'script',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
          ],
        },
      ],
    }),
    visibleText: 'Over the last 2 weeks see web or script',
    underlined: ['last 2 weeks'],
    links: [
      { text: 'web', opens: 'https://example.com' },
      { text: 'script', opens: null },
    ],
  },
  {
    name: 'shows plain text as it is',
    text: 'Is a < b & c > d?',
    visibleText: 'Is a < b & c > d?',
  },
];

export interface QuestionTextConformanceCase {
  name: string;
  /** The stored question text. */
  text: string;
  /** All text the participant sees, in order, with each run of whitespace as one space. */
  visibleText: string;
  /** Texts that are underlined, apart from links. */
  underlined?: string[];
  /** Links by their text, and the URL a tap opens, or `null` if a tap opens nothing. */
  links?: { text: string; opens: string | null }[];
}

const isTipTapDocument = (text: string): boolean => {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && 'type' in parsed;
  } catch {
    return false;
  }
};

const escapeHTML = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const BLOCK_CLOSE = /<\/(?:p|h[1-6]|li|div)>/gi;
const ONLY_CLOSING_TAGS = /^(?:\s|<\/[a-z0-9]+>)*$/i;

/**
 * Inserts `inline` before the closing tag of the innermost block that holds the last text: the
 * first block closing tag of the trailing run of closing tags (`</p></li></ul>`).
 */
const appendInline = (html: string, inline: string): string => {
  let insertAt = html.length;
  for (const match of [...html.matchAll(BLOCK_CLOSE)].reverse()) {
    if (!ONLY_CLOSING_TAGS.test(html.slice(match.index))) {
      break;
    }
    insertAt = match.index;
  }
  return html.slice(0, insertAt) + inline + html.slice(insertAt);
};
