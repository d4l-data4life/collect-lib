import { horizontalRulesToText, preserveLineBreaksInPre, storedRichTextToHTML } from './rich-text';

describe('storedRichTextToHTML', () => {
  it('keeps HTML as it is', () => {
    expect(storedRichTextToHTML('<h1>T</h1><p><strong>b</strong></p>')).toBe(
      '<h1>T</h1><p><strong>b</strong></p>'
    );
  });

  it('turns newlines into line breaks', () => {
    expect(storedRichTextToHTML('line 1\nline 2\r\nline 3\rline 4')).toBe(
      'line 1<br>line 2<br>line 3<br>line 4'
    );
  });

  it('turns horizontal rules into the text ---', () => {
    expect(storedRichTextToHTML('<p>a</p><hr><p>b</p>')).toBe('<p>a</p><p>---</p><p>b</p>');
  });

  it('reads a JSON string value as its text', () => {
    expect(storedRichTextToHTML(JSON.stringify('a\nb'))).toBe('a<br>b');
  });

  it('serializes legacy TipTap JSON, keeping the text of unknown nodes and marks', () => {
    const legacy = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'under', marks: [{ type: 'underline' }, { type: 'bold' }] },
            { type: 'text', text: ' <i>', marks: [{ type: 'italic' }] },
            {
              type: 'text',
              text: 'link',
              marks: [{ type: 'link', attrs: { href: 'https://x.org/?a="b"' } }],
            },
            { type: 'hardBreak' },
          ],
        },
        { type: 'codeBlock', content: [{ type: 'text', text: 'a\nb' }] },
        { type: 'heading', attrs: { level: 9 }, content: [{ type: 'text', text: 'h' }] },
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'item' }] }] },
          ],
        },
        { type: 'orderedList', attrs: { start: 3 }, content: [{ type: 'listItem', content: [] }] },
        { type: 'orderedList', attrs: { start: 1 }, content: [] },
        { type: 'horizontalRule' },
        { type: 'unknownNode', content: [{ type: 'text', text: 'kept' }] },
      ],
    });
    expect(storedRichTextToHTML(legacy)).toBe(
      '<p><strong><u>under</u></strong><em> &lt;i&gt;</em><a href="https://x.org/?a=&quot;b&quot;">link</a><br></p>' +
        '<pre>a<br>b</pre><h6>h</h6><ul><li><p>item</p></li></ul><ol start="3"><li></li></ol><ol></ol><p>---</p><div>kept</div>'
    );
  });

  it.each([
    ['content is a string', { type: 'doc', content: 'abc' }, '<p>abc</p>'],
    ['content is an object', { type: 'doc', content: { type: 'text', text: 'x' } }, '<p>x</p>'],
    [
      'a null node',
      { type: 'doc', content: [null, { type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] },
      '<p>a</p>',
    ],
    [
      'marks is not a list',
      { type: 'doc', content: [{ type: 'text', text: 'x', marks: 'bold' }] },
      '<p>x</p>',
    ],
    ['a null mark', { type: 'doc', content: [{ type: 'text', text: 'x', marks: [null] }] }, '<p>x</p>'],
    [
      'several blocks, one formatted',
      {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'T<1>' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'a\nb', marks: [{ type: 'bold' }, null] }] },
        ],
      },
      '<p>T&lt;1&gt;</p><p>a<br>b</p>',
    ],
  ])('shows TipTap JSON with a broken shape as its text, unstyled: %s', (_, legacy, expected) => {
    expect(storedRichTextToHTML(JSON.stringify(legacy))).toBe(expected);
  });

  it('treats JSON that is not a TipTap node as text', () => {
    expect(storedRichTextToHTML('[1,2]')).toBe('[1,2]');
    expect(storedRichTextToHTML('42')).toBe('42');
  });
});

describe('horizontalRulesToText', () => {
  it('replaces every hr, in any case and with attributes', () => {
    expect(horizontalRulesToText('<p>a</p><hr><HR class="x"/><p>b</p>')).toBe(
      '<p>a</p><p>---</p><p>---</p><p>b</p>'
    );
  });
});

describe('preserveLineBreaksInPre', () => {
  it('turns newlines inside pre into line breaks and leaves other newlines', () => {
    expect(preserveLineBreaksInPre('<p>a\nb</p><pre class="x"><code>1\n2\r\n3</code></pre>')).toBe(
      '<p>a\nb</p><pre class="x"><code>1<br>2<br>3</code></pre>'
    );
  });
});
