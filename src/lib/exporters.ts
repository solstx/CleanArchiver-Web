/**
 * 三种导出。每一种都先调用 buildCleanDom：
 * 根据当前的 deletedIds 与 includeImages，从文章 HTML 生成一份干净的克隆 DOM，再在克隆上工作。
 */
import TurndownService from 'turndown'
import { API_IMAGE_PROXY, IMAGE_CONCURRENCY } from '../config'
import type { Article } from './pipeline'
import { THEMES, type ThemeId } from './themes'

export interface ExportState {
  deletedIds: string[]
  includeImages: boolean
}

/** 生成干净的克隆 DOM：擦除的块真正移除，关闭图片时移除图片，内部标记全部去掉 */
export function buildCleanDom(article: Article, state: ExportState): HTMLElement {
  const inert = document.implementation.createHTMLDocument('')
  const root = inert.body
  root.innerHTML = article.html

  const deleted = new Set(state.deletedIds)
  root.querySelectorAll('[data-ca-id]').forEach((el) => {
    if (deleted.has(el.getAttribute('data-ca-id') ?? '')) el.remove()
  })
  if (!state.includeImages) {
    root.querySelectorAll('figure').forEach((figure) => {
      if (figure.querySelector('img')) figure.remove()
    })
    root.querySelectorAll('img').forEach((img) => img.remove())
  }
  root.querySelectorAll('[data-ca-id]').forEach((el) => el.removeAttribute('data-ca-id'))
  return root
}

/** 文件名：保留中文等文字，只替换文件系统不允许的字符 */
export function slugify(title: string): string {
  const slug = title
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80)
  return slug || 'article'
}

export function downloadText(filename: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // 非安全上下文或权限被拒时的退路
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('unexpected result')))
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.readAsDataURL(blob)
  })
}

async function fetchAsDataUrl(src: string): Promise<string> {
  const response = await fetch(`${API_IMAGE_PROXY}?url=${encodeURIComponent(src)}`)
  if (!response.ok || !(response.headers.get('Content-Type') ?? '').startsWith('image/')) throw new Error('image fetch failed')
  return blobToDataUrl(await response.blob())
}

/**
 * 把克隆 DOM 里的图片换成 data: Base64。
 * 同时最多 IMAGE_CONCURRENCY 张；任何一张失败都保留它原来的 src，不中断导出。
 */
export async function inlineImages(root: HTMLElement, onProgress: (done: number, total: number) => void): Promise<{ total: number; failed: number }> {
  const bySrc = new Map<string, HTMLImageElement[]>()
  root.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? ''
    if (!/^https?:\/\//i.test(src)) return
    bySrc.set(src, [...(bySrc.get(src) ?? []), img])
  })

  const queue = Array.from(bySrc.entries())
  const total = queue.length
  let done = 0
  let failed = 0
  onProgress(0, total)

  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const [src, images] = job
      try {
        const dataUrl = await fetchAsDataUrl(src)
        images.forEach((img) => img.setAttribute('src', dataUrl))
      } catch {
        failed += 1
      }
      done += 1
      onProgress(done, total)
    }
  }
  await Promise.all(Array.from({ length: Math.min(IMAGE_CONCURRENCY, total) }, worker))
  return { total, failed }
}

export interface OfflineHtmlOptions {
  theme: ThemeId
  fontSize: number
  width: number
  labels: { source: string; savedOn: string; footer: string }
}

/** 拼出完整的单文件 HTML：内嵌当前主题的极简样式，不引用任何外部资源、不含任何脚本 */
export function buildOfflineHtml(article: Article, root: HTMLElement, options: OfflineHtmlOptions): string {
  const c = THEMES[options.theme]
  const meta = [article.byline, article.siteName].filter(Boolean).map((s) => escapeHtml(s as string))
  if (article.sourceUrl) meta.push(`<a href="${escapeHtml(article.sourceUrl)}">${escapeHtml(options.labels.source)}</a>`)
  meta.push(`${escapeHtml(options.labels.savedOn)} ${new Date().toISOString().slice(0, 10)}`)

  const css = `
:root{color-scheme:${c.scheme}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:${c.bg};color:${c.text};font:${options.fontSize}px/1.8 -apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;overflow-wrap:anywhere}
main{max-width:${options.width + 96}px;margin:0 auto;padding:48px 24px 64px}
.sheet{background:${c.surface};border-radius:20px;padding:48px}
h1.title{font-size:1.8em;line-height:1.25;letter-spacing:-.02em;margin:0 0 .5em}
.meta{font-size:.78em;color:${c.muted};margin:0 0 2em}
.meta span+span::before,.meta span+a::before,.meta a+span::before{content:"  ·  "}
p,ul,ol,blockquote,pre,table,figure{margin:1.1em 0}
h1,h2,h3,h4,h5,h6{line-height:1.3;letter-spacing:-.01em;margin:1.8em 0 .6em}
h1{font-size:1.6em}h2{font-size:1.35em}h3{font-size:1.15em}h4,h5,h6{font-size:1em}
a{color:${c.accent};text-underline-offset:3px}
img{max-width:100%;height:auto;border-radius:10px;display:block;margin:0 auto}
figcaption{font-size:.8em;color:${c.muted};text-align:center;margin-top:.6em}
blockquote{border-left:3px solid ${c.line};padding-left:1em;margin-left:0;color:${c.muted}}
pre{background:${c.code};padding:1em;border-radius:12px;overflow-x:auto;font-size:.82em;line-height:1.6}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em;background:${c.code};padding:.1em .35em;border-radius:6px}
pre code{background:none;padding:0;font-size:1em}
table{border-collapse:collapse;width:100%;font-size:.9em}
th,td{border:1px solid ${c.line};padding:.5em .7em;text-align:left;vertical-align:top}
hr{border:0;border-top:1px solid ${c.line};margin:2em 0}
footer{font-size:.75em;color:${c.muted};text-align:center;margin-top:32px}
@media (max-width:640px){main{padding:0}.sheet{border-radius:0;padding:28px 20px}}
@media print{
html,body,main{height:auto!important;min-height:0!important;overflow:visible!important;background:#ffffff!important;color:#111827!important}
main{max-width:none;padding:0}.sheet{background:#fff;padding:0;border-radius:0}
a{color:inherit}.meta,figcaption,blockquote,footer{color:#4b5563}
pre{white-space:pre-wrap;overflow:visible}
figure,img,pre,table,blockquote{break-inside:avoid;page-break-inside:avoid}
h1,h2,h3{break-after:avoid;page-break-after:avoid}
}`.trim()

  return `<!doctype html>
<html lang="${escapeHtml(article.lang ?? 'und')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: https: http:; style-src 'unsafe-inline'">
<meta name="generator" content="CleanArchiver Web">
<title>${escapeHtml(article.title)}</title>
<style>${css}</style>
</head>
<body>
<main>
<div class="sheet">
<h1 class="title">${escapeHtml(article.title)}</h1>
<p class="meta">${meta.map((m) => (m.startsWith('<a') ? m : `<span>${m}</span>`)).join('')}</p>
<article>
${root.innerHTML}
</article>
</div>
<footer>${escapeHtml(options.labels.footer)}</footer>
</main>
</body>
</html>
`
}

/** Markdown：ATX 标题、围栏代码块；另外补了表格与图注两条 turndown 默认没有的规则 */
export function toMarkdown(article: Article, root: HTMLElement, sourceLabel: string): string {
  const service = new TurndownService({
    headingStyle: 'atx',
    hr: '---',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
    strongDelimiter: '**',
  })

  service.addRule('figcaption', {
    filter: 'figcaption',
    replacement: (content) => (content.trim() ? `\n\n*${content.trim()}*\n\n` : ''),
  })

  const cellText = (cell: Element) => service.turndown(cell.innerHTML).replace(/\s*\n+\s*/g, ' ').replace(/\|/g, '\\|').trim()
  service.addRule('table', {
    filter: 'table',
    replacement: (_content, node) => {
      const rows = Array.from((node as HTMLElement).querySelectorAll('tr'))
        .map((tr) => Array.from(tr.children).filter((c) => /^(TH|TD)$/.test(c.tagName)).map(cellText))
        .filter((cells) => cells.length > 0)
      const head = rows[0]
      if (!head) return ''
      const columns = Math.max(...rows.map((r) => r.length))
      const line = (cells: string[]) => `| ${Array.from({ length: columns }, (_, i) => cells[i] ?? '').join(' | ')} |`
      return `\n\n${[line(head), line(Array.from({ length: columns }, () => '---')), ...rows.slice(1).map(line)].join('\n')}\n\n`
    },
  })

  const header = [`# ${article.title}`]
  if (article.sourceUrl) header.push(`> ${sourceLabel}: <${article.sourceUrl}>`)
  return `${header.join('\n\n')}\n\n${service.turndown(root.innerHTML).trim()}\n`
}

/**
 * 导出 PDF：交给浏览器的打印功能，这样得到的 PDF 文字可选、可搜索。
 * 分页与配色由 index.css 里的 @media print 规则负责。
 */
export async function printArticle(container: HTMLElement | null, title: string): Promise<void> {
  // 等图片加载完再打印，否则 PDF 里会缺图
  const pending = Array.from(container?.querySelectorAll('img') ?? []).filter((img) => !img.complete)
  if (pending.length > 0) {
    await Promise.race([
      Promise.all(
        pending.map(
          (img) =>
            new Promise<void>((resolve) => {
              img.addEventListener('load', () => resolve(), { once: true })
              img.addEventListener('error', () => resolve(), { once: true })
            }),
        ),
      ),
      new Promise<void>((resolve) => window.setTimeout(resolve, 4000)),
    ])
  }

  // 浏览器用页面标题作为 PDF 的默认文件名
  const previous = document.title
  const restore = () => {
    document.title = previous
  }
  document.title = slugify(title)
  window.addEventListener('afterprint', restore, { once: true })
  window.print()
  window.setTimeout(restore, 60_000)
}
