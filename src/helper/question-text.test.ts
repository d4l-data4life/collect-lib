import {
  appendToLastLine,
  isQuestionTextLink,
  QUESTION_TEXT_CONFORMANCE_CASES,
  questionTextToHTML,
} from './question-text';

const tipTap = (...content: object[]) => JSON.stringify({ type: 'doc', content });
const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

describe('questionTextToHTML', () => {
  it('returns HTML unchanged', () => {
    expect(questionTextToHTML('<p>Over the <u>last 2 weeks</u></p>')).toEqual({
      html: '<p>Over the <u>last 2 weeks</u></p>',
      source: 'html',
    });
  });

  it('counts a single tag as HTML', () => {
    expect(questionTextToHTML('Today I feel <answer>').source).toBe('html');
  });

  it('escapes plain text and keeps its line breaks', () => {
    expect(questionTextToHTML('Is a < b & "c"?\nYes\r\nNo')).toEqual({
      html: 'Is a &lt; b &amp; &quot;c&quot;?<br>Yes<br>No',
      source: 'plain',
    });
  });

  it('serializes TipTap JSON with underline, strike and inline code', () => {
    const text = tipTap({
      type: 'paragraph',
      content: [
        { type: 'text', text: 'u', marks: [{ type: 'underline' }] },
        { type: 'text', text: 's', marks: [{ type: 'strike' }] },
        { type: 'text', text: 'c', marks: [{ type: 'code' }] },
      ],
    });
    expect(questionTextToHTML(text)).toEqual({
      html: '<p><u>u</u><s>s</s><code>c</code></p>',
      source: 'tiptap',
    });
  });

  it.each([
    ['a JSON string', JSON.stringify('text')],
    ['a JSON number', '42'],
    ['a JSON list', '[{"type":"doc"}]'],
    ['a JSON object without a type', '{"content":[]}'],
  ])('treats %s as plain text', (_, text) => {
    expect(questionTextToHTML(text).source).toBe('plain');
  });
});

describe('appendToLastLine', () => {
  const mark = '<sup>*</sup>';

  it.each([
    ['a paragraph', '<p>a</p><p>b</p>', '<p>a</p><p>b<sup>*</sup></p>'],
    ['a list', '<ul><li><p>a</p></li></ul>', '<ul><li><p>a<sup>*</sup></p></li></ul>'],
    ['a heading', '<h2>a</h2>', '<h2>a<sup>*</sup></h2>'],
    ['inline formatting', '<p><strong>a</strong></p>', '<p><strong>a</strong><sup>*</sup></p>'],
  ])('puts the required mark inside the last block of %s', (_, html, expected) => {
    expect(appendToLastLine({ html, source: 'tiptap' }, { requiredMark: mark })).toBe(expected);
  });

  it('puts the required mark after text outside a block', () => {
    expect(appendToLastLine({ html: '<p>a</p>b', source: 'tiptap' }, { requiredMark: mark })).toBe(
      '<p>a</p>b<sup>*</sup>'
    );
  });

  it('adds the required mark to plain text', () => {
    expect(appendToLastLine(questionTextToHTML('a\nb'), { requiredMark: mark })).toBe('a<br>b<sup>*</sup>');
  });

  it('adds no required mark to text authored as HTML, but still the trailing HTML', () => {
    expect(
      appendToLastLine(questionTextToHTML('<p>a *</p>'), { trailing: ' (en)', requiredMark: mark })
    ).toBe('<p>a * (en)</p>');
  });

  it('puts the trailing HTML before the required mark', () => {
    expect(
      appendToLastLine(questionTextToHTML(tipTap(paragraph('a'))), { trailing: ' (en)', requiredMark: mark })
    ).toBe('<p>a (en)<sup>*</sup></p>');
  });

  it('changes nothing without trailing HTML or a required mark', () => {
    expect(appendToLastLine(questionTextToHTML('<p>a</p>'))).toBe('<p>a</p>');
  });
});

describe('isQuestionTextLink', () => {
  it.each([
    'https://example.com',
    'http://example.com',
    'mailto:a@b.c',
    'tel:+4930123',
    '  HTTPS://example.com ',
  ])('allows %s', (href) => expect(isQuestionTextLink(href)).toBe(true));

  it.each([
    'javascript:alert(1)',
    'care.data4life.collect://reset',
    'intent://scan#Intent;end',
    'sms:+4930123',
    'file:///etc/passwd',
    'example.com',
    '',
  ])('blocks %s', (href) => expect(isQuestionTextLink(href)).toBe(false));
});

describe('QUESTION_TEXT_CONFORMANCE_CASES', () => {
  it('have unique names', () => {
    const names = QUESTION_TEXT_CONFORMANCE_CASES.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('list links that open as allowed links', () => {
    for (const { links = [] } of QUESTION_TEXT_CONFORMANCE_CASES) {
      for (const { opens } of links) {
        expect(opens === null || isQuestionTextLink(opens)).toBe(true);
      }
    }
  });
});
