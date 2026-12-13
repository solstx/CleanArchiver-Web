/**
 * 净化管线，全部在浏览器端完成：
 * DOMParser 解析 → 预处理（绝对化 URL、修复懒加载、记下 og:image）→ Readability 提取正文
 * → DOMPurify 清洗 → 补头图 → 给每个可删内容块打上稳定的 data-ca-id。
 *
 * 产出是一段 HTML 字符串。之后的阅读、橡皮擦、导出都以这段字符串为准，不再回头改它。
 */
import { Readability } from '@mozilla/readability'
import DOMPurify from 'dompurify'
import { AppError } from './api'

export interface Article {
  title: string
  byline: string | null
  siteName: string | null
  sourceUrl: string | null
  /** 已清洗、已标注 data-ca-id 的正文 HTML */
  html: string
  lang: string | null
}

/** 橡皮擦可以单独擦掉的内容块 */
export const BLOCK_SELECTOR = 'p, figure, img, div, blockquote, ul, ol, table, pre, h1, h2, h3, h4, h5, h6, section, aside'

const LAZY_ATTRS = ['data-src', 'data-original', 'data-actualsrc', 'data-lazy-src']

const ALLOWED_TAGS = [
  'p', 'br', 'hr', 'div', 'span', 'section', 'aside',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'a', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins', 'mark', 'small', 'sub', 'sup', 'abbr', 'cite', 'q', 'time', 'kbd',
  'blockquote', 'pre', 'code',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'figure', 'figcaption', 'img',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
  'ruby', 'rt', 'rp',
]
const ALLOWED_ATTR = ['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'scope', 'start', 'reversed', 'datetime', 'cite', 'lang', 'dir']

function isHttpUrl(value: string | null | undefined): value is string {
  return !!value && /^https?:\/\//i.test(value)
}

function resolveUrl(value: string, base: string | null): string | null {
  try {
    return base ? new URL(value.trim(), base).href : new URL(value.trim()).href
  } catch {
    return null
  }
}

/** srcset 的第一项：URL 在前、描述符在后，取第一个空白前的片段即可 */
function firstSrcsetUrl(srcset: string | null): string | null {
  if (!srcset) return null
  const first = srcset.trim().split(/\s+/)[0]?.replace(/,$/, '')
  return first || null
}

function isPlaceholderSrc(src: string | null): boolean {
  if (!src) return true
  if (src.startsWith('data:') && src.length < 512) return true
  return /(?:blank|spacer|placeholder|loading|lazy|grey|gray|1x1)[^/]*\.(?:gif|png|svg|jpe?g)(?:$|\?)/i.test(src)
}

/** 浏览器「另存为」的文件、或粘贴的片段里，尽量找出它原本的网址，用来补全相对链接 */
function detectSourceUrl(rawHtml: string, doc: Document): string | null {
  const saved = /<!--\s*saved from url=\(\d+\)(\S+?)\s*-->/i.exec(rawHtml.slice(0, 2048))?.[1]
  const candidates = [
    saved,
    doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
    doc.querySelector('meta[property="og:url"]')?.getAttribute('content'),
  ]
  return candidates.find(isHttpUrl) ?? null
}

/** Readability 之前的预处理：修复懒加载图片，并把相对 URL 转成绝对 URL */
function preprocess(doc: Document, base: string | null): void {
  doc.querySelectorAll('img').forEach((img) => {
    const lazy = LAZY_ATTRS.map((name) => img.getAttribute(name)).find((v) => v && !isPlaceholderSrc(v))
    let chosen = lazy ?? null
    if (!chosen && isPlaceholderSrc(img.getAttribute('src'))) {
      chosen =
        firstSrcsetUrl(img.getAttribute('srcset')) ??
        firstSrcsetUrl(img.getAttribute('data-srcset')) ??
        firstSrcsetUrl(img.closest('picture')?.querySelector('source[srcset]')?.getAttribute('srcset') ?? null)
    }
    if (chosen) img.setAttribute('src', chosen)
    // 只保留 src：之后的加载失败降级、内联成 Base64 都只需要处理这一个地址
    img.removeAttribute('srcset')
    img.removeAttribute('sizes')
    img.removeAttribute('loading')
  })

  doc.querySelectorAll('a[href], area[href]').forEach((el) => {
    const href = el.getAttribute('href') ?? ''
    if (!href || href.startsWith('#')) return
    const abs = resolveUrl(href, base)
    if (abs) el.setAttribute('href', abs)
  })
  doc.querySelectorAll('img[src], source[src], video[src], audio[src]').forEach((el) => {
    const src = el.getAttribute('src') ?? ''
    if (!src || src.startsWith('data:')) return
    const abs = resolveUrl(src, base)
    if (abs) el.setAttribute('src', abs)
  })
}

function ogImage(doc: Document, base: string | null): string | null {
  const raw = doc
    .querySelector('meta[property="og:image"], meta[name="og:image"], meta[property="og:image:url"], meta[name="twitter:image"]')
    ?.getAttribute('content')
  if (!raw) return null
  if (raw.startsWith('data:image/')) return raw
  const abs = resolveUrl(raw, base)
  return isHttpUrl(abs) ? abs : null
}

/** Readability 提取失败（常见于粘贴的片段）时的退路：用整个 body，去掉明显不是正文的部分 */
function fallbackContent(doc: Document): string {
  const body = doc.body.cloneNode(true) as HTMLElement
  body.querySelectorAll('script, style, noscript, template, iframe, form, nav, header, footer, button, input, select, textarea, svg, canvas, link, meta').forEach((el) => el.remove())
  return body.innerHTML
}

const stripQuery = (url: string) => url.split(/[?#]/)[0] ?? url

/** 正文开头（约 500 字以内）是否已经有图 */
function hasLeadImage(root: HTMLElement): boolean {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  let seen = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      seen += (node.textContent ?? '').trim().length
      if (seen > 500) return false
    } else if ((node as Element).tagName === 'IMG') {
      return true
    }
  }
  return false
}

function plainTextToHtml(text: string): string {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escape(block).replace(/\n/g, '<br>')}</p>`)
    .join('\n')
}

const normalizeText = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()

/** target 之前是否已经出现过正文文字 */
function hasTextBefore(root: HTMLElement, target: Element): boolean {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node === target) return false
    if (node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim()) return true
  }
  return false
}

export const looksLikeHtml = (text: string) => /<\/?[a-z][a-z0-9]*(\s[^>]*)?>/i.test(text)

export interface ProcessOptions {
  /** 这段 HTML 来自哪个网址；用于补全相对链接。粘贴 / 上传时可以不填 */
  baseUrl?: string | null
  fallbackTitle: string
}

export function processHtml(rawInput: string, options: ProcessOptions): Article {
  const raw = looksLikeHtml(rawInput) ? rawInput : plainTextToHtml(rawInput)
  const doc = new DOMParser().parseFromString(raw, 'text/html')

  const sourceUrl = isHttpUrl(options.baseUrl) ? options.baseUrl : detectSourceUrl(raw, doc)
  // 页面自带 <base> 时以它为准，这与浏览器解析相对地址的规则一致
  const declaredBase = doc.querySelector('base[href]')?.getAttribute('href')
  const base = (declaredBase && resolveUrl(declaredBase, sourceUrl)) || sourceUrl

  // 先克隆再处理：Readability 会直接改动传给它的文档
  const work = doc.cloneNode(true) as Document
  if (base) {
    work.querySelectorAll('base').forEach((el) => el.remove())
    const baseEl = work.createElement('base')
    baseEl.setAttribute('href', base)
    work.head.prepend(baseEl)
  }
  preprocess(work, base)
  const heroCandidate = ogImage(work, base)
  const bodyTextLength = (work.body.textContent ?? '').trim().length
  const fallbackHtml = fallbackContent(work)
  const fallbackDocTitle = work.title.trim() || work.querySelector('h1, h2')?.textContent?.trim() || ''
  const pageHeading = normalizeText(work.querySelector('h1')?.textContent)

  const parsed = new Readability(work, { charThreshold: 200 }).parse()
  const parsedLength = (parsed?.textContent ?? '').trim().length
  const useParsed = !!parsed?.content && parsedLength >= Math.min(200, bodyTextLength * 0.3)
  const contentHtml = useParsed ? (parsed.content ?? '') : fallbackHtml

  // 严格清洗：只留排版标签与图片，脚本、事件属性、内联样式、data-* 全部丢弃
  const clean = DOMPurify.sanitize(contentHtml, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false })

  // 在一个不会加载任何资源的独立文档里做后处理
  const inert = document.implementation.createHTMLDocument('')
  let root: HTMLElement = inert.body
  root.innerHTML = clean

  // 拆掉 Readability 套在最外面的包装层，否则在段落间隙点一下橡皮擦就会擦掉整篇文章
  for (;;) {
    const only = root.children.length === 1 ? root.firstElementChild : null
    const hasOwnText = Array.from(root.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim())
    if (only instanceof HTMLElement && /^(DIV|SECTION|ARTICLE|MAIN)$/.test(only.tagName) && !hasOwnText) root = only
    else break
  }

  root.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? ''
    if (!/^https?:\/\//i.test(src) && !src.startsWith('data:image/')) {
      img.remove()
      return
    }
    img.setAttribute('referrerpolicy', 'no-referrer')
    img.setAttribute('decoding', 'async')
    if (!img.hasAttribute('alt')) img.setAttribute('alt', '')
  })
  root.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') ?? ''
    if (href.startsWith('#')) return
    if (!/^(https?:|mailto:)/i.test(href)) {
      a.removeAttribute('href')
      return
    }
    a.setAttribute('target', '_blank')
    a.setAttribute('rel', 'noopener noreferrer nofollow')
  })

  // 正文开头没有图、而页面声明了 og:image：把它补成头图
  if (heroCandidate && !hasLeadImage(root)) {
    const duplicate = Array.from(root.querySelectorAll('img')).some((img) => stripQuery(img.getAttribute('src') ?? '') === stripQuery(heroCandidate))
    if (!duplicate) {
      const figure = inert.createElement('figure')
      const img = inert.createElement('img')
      img.setAttribute('src', heroCandidate)
      img.setAttribute('alt', '')
      img.setAttribute('referrerpolicy', 'no-referrer')
      img.setAttribute('decoding', 'async')
      figure.append(img)
      root.prepend(figure)
    }
  }

  if (!(root.textContent ?? '').trim() && !root.querySelector('img')) throw new AppError('EMPTY_CONTENT')

  // 标题：<title> 往往带着「 - 站点名」后缀，页面自己的 <h1> 更干净
  const firstLine = (root.textContent ?? '').trim().split('\n')[0]?.trim().slice(0, 60) ?? ''
  let title = (useParsed && parsed.title?.trim()) || fallbackDocTitle || firstLine || options.fallbackTitle
  if (pageHeading.length >= 4 && title !== pageHeading && title.includes(pageHeading)) title = pageHeading
  // 正文开头如果又重复了一遍标题，去掉它
  const leading = root.querySelector('h1, h2')
  if (leading && normalizeText(leading.textContent) === normalizeText(title) && !hasTextBefore(root, leading)) leading.remove()

  // 稳定 ID：橡皮擦只记录这些 ID，从不改动渲染出来的 DOM
  root.querySelectorAll(BLOCK_SELECTOR).forEach((el, index) => el.setAttribute('data-ca-id', `ca-${index}`))

  return {
    title,
    byline: (useParsed && parsed.byline?.trim()) || null,
    siteName: (useParsed && parsed.siteName?.trim()) || null,
    sourceUrl,
    html: root.innerHTML,
    lang: (useParsed && parsed.lang) || doc.documentElement.getAttribute('lang') || null,
  }
}
