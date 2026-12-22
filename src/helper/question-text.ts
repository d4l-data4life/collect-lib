import { escapeHTML, isTipTapJSONNode, parseJSON, storedRichTextToHTML } from './rich-text';

// Don't add 'script': both renderers already drop it with its content, but listing it makes
// @native-html/render (phoenix) show the script's code as text.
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
  'link',
] as const;

export const QUESTION_TEXT_LINK = /^(?:https?|mailto|tel):/i;

export const isQuestionTextLink = (href: string): boolean => QUESTION_TEXT_LINK.test(href.trim());

export type QuestionTextSource = 'tiptap' | 'html' | 'plain';

export interface QuestionTextHTML {
  html: string;
  source: QuestionTextSource;
}

const HTML_TAG = /<\/?[a-z][a-z0-9]*(?:\s[^>]*)?\/?>/i;

export const questionTextToHTML = (text: string): QuestionTextHTML => {
  if (isTipTapJSONNode(parseJSON(text))) {
    return { html: storedRichTextToHTML(text), source: 'tiptap' };
  }
  if (HTML_TAG.test(text)) {
    return { html: text, source: 'html' };
  }
  return { html: escapeHTML(text).replace(/\r\n|\r|\n/g, '<br>'), source: 'plain' };
};

export const appendToLastLine = (
  { html, source }: QuestionTextHTML,
  { trailing = '', requiredMark = '' }: { trailing?: string; requiredMark?: string } = {}
): string => appendInline(html, trailing + (source === 'html' ? '' : requiredMark));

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
    name: 'drops script and link tags with their content',
    text: '<p>Before<script>alert(1)</script> after</p><link rel="stylesheet" href="https://x.example/a.css">',
    visibleText: 'Before after',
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
            { type: 'text', text: 'last 2 weeks', marks: [{ type: 'bold' }] },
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
  text: string;
  visibleText: string;
  underlined?: string[];
  links?: { text: string; opens: string | null }[];
}

const BLOCK_CLOSE = /<\/(?:p|h[1-6]|li|div)>/gi;
const ONLY_CLOSING_TAGS = /^(?:\s|<\/[a-z0-9]+>)*$/i;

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
