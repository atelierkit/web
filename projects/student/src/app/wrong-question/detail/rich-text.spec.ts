import { describe, expect, it } from 'vitest';

import { escapeHtml, renderRichText } from './rich-text';

describe('转义', () => {
  it('把标签与引号转成实体', () => {
    expect(escapeHtml('<img src="x" onerror="y">')).toBe(
      '&lt;img src=&quot;x&quot; onerror=&quot;y&quot;&gt;',
    );
  });
});

describe('渲染富文本', () => {
  it('普通文本包成段落', () => {
    expect(renderRichText('先通分再比较')).toBe('<p>先通分再比较</p>');
  });

  it('空行分段', () => {
    expect(renderRichText('第一段\n\n第二段')).toBe('<p>第一段</p><p>第二段</p>');
  });

  it('段内单个换行保留为 <br>', () => {
    expect(renderRichText('第一行\n第二行')).toBe('<p>第一行<br>第二行</p>');
  });

  it('加粗', () => {
    expect(renderRichText('注意 **符号** 容易错')).toBe('<p>注意 <strong>符号</strong> 容易错</p>');
  });

  it('无序列表与有序列表', () => {
    expect(renderRichText('- 通分\n- 比较分子')).toBe('<ul><li>通分</li><li>比较分子</li></ul>');
    expect(renderRichText('1. 通分\n2. 比较')).toBe('<ol><li>通分</li><li>比较</li></ol>');
  });

  it('行内代码里的标签被转义，不会被当成 HTML', () => {
    expect(renderRichText('写成 `x<y`')).toBe('<p>写成 <code>x&lt;y</code></p>');
  });

  it('原始 HTML 一律转义 —— 模型输出不能直接进 DOM', () => {
    const html = renderRichText('<script>alert(1)</script>');

    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('行内公式交给 KaTeX', () => {
    const html = renderRichText('因为 $x^2=1$，所以');

    expect(html).toContain('class="katex"');
    expect(html).not.toContain('$x^2=1$');
  });

  it('块级公式单独渲染', () => {
    const html = renderRichText('$$x=\\frac{-b}{2a}$$');

    expect(html).toContain('katex-display');
  });

  it('公式语法错误时不抛，退化成代码', () => {
    const html = renderRichText('$\\frac{1}{$');

    expect(html).toContain('katex');
  });
});
