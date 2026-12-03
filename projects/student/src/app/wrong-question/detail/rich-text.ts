import katex from 'katex';

/** 占位符分隔符，注：用控制字符，正常正文不会包含 */
const SLOT = '\u0001';

/**
 * 转义 HTML
 *
 * 注：所有用户/模型产出的文本都必须先过这一步，再谈"加粗、列表"这类标记替换。
 * 顺序反了就是把模型输出直接当 HTML 插进 DOM。
 *
 * @param text 原始文本
 * @returns 转义后的文本
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 渲染一条公式
 *
 * 注：`throwOnError: false` —— 公式语法错时 KaTeX 输出红色原文而不是抛异常，
 * 一条烂公式不该让整个详情页白屏。
 *
 * @param tex LaTeX 源码
 * @param display 是否块级公式
 * @returns HTML
 */
function renderFormula(tex: string, display: boolean): string {
  try {
    return katex.renderToString(tex, {
      throwOnError: false,
      displayMode: display,
      output: 'html',
    });
  } catch {
    return `<code>${escapeHtml(tex)}</code>`;
  }
}

/**
 * 把一段带 Markdown 与 LaTeX 的文本渲染成 HTML
 *
 * 只支持详情页真正用到的语法：段落、无序/有序列表、`**加粗**`、`` `行内代码` ``、
 * `$行内公式$`、`$$块级公式$$`。**不支持原始 HTML** —— 这是刻意的：
 * 引入完整 Markdown 库要么带一个消毒库，要么把模型输出当 HTML 信任，两条都不划算。
 *
 * 处理顺序（不能变）：
 * 1. 先摘出公式与行内代码，换成占位符（否则转义会破坏 `\\` 与 `<`）；
 * 2. 转义剩余文本；
 * 3. 替换加粗标记；
 * 4. 按行分块成段落与列表；
 * 5. 最后把占位符还原成 KaTeX / `<code>` 的 HTML。
 *
 * @param text 原始文本
 * @returns 可直接插入 DOM 的 HTML
 */
export function renderRichText(text: string): string {
  /** 占位内容 */
  const slots: string[] = [];

  /**
   * 放入一个占位符
   *
   * @param html 要还原的 HTML
   * @returns 占位符
   */
  const put = (html: string): string => {
    slots.push(html);
    return `${SLOT}${slots.length - 1}${SLOT}`;
  };

  /** 工作副本 */
  let work = text ?? '';

  // 1. 块级公式 → 行内代码 → 行内公式（代码优先，代码里的 $ 不当公式）
  work = work.replace(/\$\$([\s\S]+?)\$\$/g, (_match, tex: string) =>
    put(renderFormula(tex.trim(), true)),
  );
  work = work.replace(/`([^`\n]+)`/g, (_match, code: string) =>
    put(`<code>${escapeHtml(code)}</code>`),
  );
  work = work.replace(/\$([^$\n]+?)\$/g, (_match, tex: string) =>
    put(renderFormula(tex.trim(), false)),
  );

  // 2. 转义
  work = escapeHtml(work);

  // 3. 加粗
  work = work.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');

  // 4. 分块
  /** 行 */
  const lines = work.split(/\r?\n/);
  /** 输出 */
  const out: string[] = [];
  /** 当前块类型 */
  let mode: 'none' | 'p' | 'ul' | 'ol' = 'none';
  /** 当前段落缓冲 */
  let buffer: string[] = [];

  /** 收尾当前块 */
  const flush = (): void => {
    if (mode === 'p' && buffer.length) {
      out.push(`<p>${buffer.join('<br>')}</p>`);
    } else if (mode === 'ul' || mode === 'ol') {
      out.push(`<${mode}>${buffer.join('')}</${mode}>`);
    }
    buffer = [];
    mode = 'none';
  };

  for (const raw of lines) {
    /** 去掉首尾空白后的行 */
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    /** 无序列表项 */
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    /** 有序列表项 */
    const ordered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (bullet) {
      if (mode !== 'ul') {
        flush();
        mode = 'ul';
      }
      buffer.push(`<li>${bullet[1]}</li>`);
      continue;
    }
    if (ordered) {
      if (mode !== 'ol') {
        flush();
        mode = 'ol';
      }
      buffer.push(`<li>${ordered[1]}</li>`);
      continue;
    }
    if (mode !== 'p') {
      flush();
      mode = 'p';
    }
    buffer.push(line);
  }
  flush();

  // 5. 还原占位符
  return out
    .join('')
    .replace(
      new RegExp(`${SLOT}(\\d+)${SLOT}`, 'g'),
      (_match, index: string) => slots[Number(index)] ?? '',
    );
}
