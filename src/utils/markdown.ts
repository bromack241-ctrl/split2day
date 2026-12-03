/**
 * 极简 Markdown 渲染。
 * 先转义再替换标签 —— 顺序不能反，否则正文里的 < 会把页面搞坏。
 * 只支持「怎么做」里真正会用到的那几种语法：标题、列表、引用、代码、粗体、行内代码。
 */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inline(s: string): string {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

export function renderMarkdownLite(src: string): string {
  const escaped = escapeHtml(src)
  const lines = escaped.split(/\r?\n/)
  const out: string[] = []
  let listType: 'ul' | 'ol' | null = null
  let inCode = false
  let codeBuf: string[] = []

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`)
      listType = null
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd()

    if (line.trim().startsWith('```')) {
      if (inCode) {
        out.push(`<pre class="my-2 overflow-x-auto rounded-lg bg-ink-950 p-3 text-xs leading-6"><code>${codeBuf.join('\n')}</code></pre>`)
        codeBuf = []
        inCode = false
      } else {
        closeList()
        inCode = true
      }
      continue
    }
    if (inCode) {
      codeBuf.push(raw)
      continue
    }

    if (!line.trim()) {
      closeList()
      continue
    }

    let m: RegExpExecArray | null
    if ((m = /^(#{2,4})\s+(.*)$/.exec(line))) {
      closeList()
      out.push(`<h3>${inline(m[2])}</h3>`)
      continue
    }
    if ((m = /^&gt;\s?(.*)$/.exec(line))) {
      closeList()
      out.push(`<blockquote>${inline(m[1])}</blockquote>`)
      continue
    }
    if ((m = /^\s*[-*]\s+(.*)$/.exec(line))) {
      if (listType !== 'ul') {
        closeList()
        out.push('<ul>')
        listType = 'ul'
      }
      out.push(`<li>${inline(m[1])}</li>`)
      continue
    }
    if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) {
      if (listType !== 'ol') {
        closeList()
        out.push('<ol>')
        listType = 'ol'
      }
      out.push(`<li>${inline(m[1])}</li>`)
      continue
    }

    closeList()
    out.push(`<p>${inline(line)}</p>`)
  }

  closeList()
  if (inCode && codeBuf.length) {
    out.push(`<pre class="my-2 overflow-x-auto rounded-lg bg-ink-950 p-3 text-xs leading-6"><code>${codeBuf.join('\n')}</code></pre>`)
  }
  return out.join('\n')
}