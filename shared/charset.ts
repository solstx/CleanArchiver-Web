/**
 * HTML 编码检测与解码。只用 TextDecoder / Uint8Array，
 * 所以 Pages Function、Node 里的 dev middleware、浏览器里读取上传的 .html 文件都用这一份。
 */

const ALIASES: Record<string, string> = {
  utf8: 'utf-8',
  gb2312: 'gbk',
  'x-gbk': 'gbk',
  gb_2312: 'gbk',
  'gb_2312-80': 'gbk',
}

function normalize(label: string | undefined | null): string | null {
  if (!label) return null
  const key = label.trim().toLowerCase()
  const name = ALIASES[key] ?? key
  try {
    // 借 TextDecoder 判断这个编码名在当前运行环境里是否受支持
    new TextDecoder(name)
    return name
  } catch {
    return null
  }
}

/** 检测顺序：BOM → Content-Type 响应头 → 前 2048 字节里的 <meta charset> → 默认 utf-8 */
export function detectCharset(bytes: Uint8Array, contentType?: string | null): string {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8'
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le'
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be'

  const fromHeader = normalize(/charset\s*=\s*["']?([\w.:-]+)/i.exec(contentType ?? '')?.[1])
  if (fromHeader) return fromHeader

  // 用单字节编码粗读文件头：<meta> 标签本身都是 ASCII，不受真实编码影响
  const head = new TextDecoder('iso-8859-1').decode(bytes.subarray(0, 2048))
  const fromMeta = normalize(/<meta[^>]+charset\s*=\s*["']?\s*([\w.:-]+)/i.exec(head)?.[1])
  return fromMeta ?? 'utf-8'
}

export function decodeHtml(bytes: Uint8Array, contentType?: string | null): { html: string; charset: string } {
  const charset = detectCharset(bytes, contentType)
  return { html: new TextDecoder(charset, { fatal: false, ignoreBOM: false }).decode(bytes), charset }
}
