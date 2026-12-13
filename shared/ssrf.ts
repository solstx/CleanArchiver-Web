/**
 * 纯字符串级的 SSRF 校验，只用 URL 这一个 Web 标准 API。
 * Pages Function、本地 dev middleware 共用这一份。
 *
 * 能拦住的：非 http(s) 协议、localhost / *.local / *.internal、
 * 以及私网、回环、链路本地、云元数据等 IP 字面量（含 2130706433、0x7f.1 这类变体，
 * 因为 URL 解析器会先把它们规范化成点分十进制）。
 * 拦不住的：一个公网域名被解析到内网地址（DNS rebinding）。Web 标准 API 做不了 DNS 解析，
 * 这一层在 Cloudflare 上由平台兜底（Worker 访问不到你的内网）。
 */

export type UrlCheck =
  | { ok: true; url: URL }
  | { ok: false; code: 'INVALID_URL' | 'FORBIDDEN_TARGET'; message: string }

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal']

function isPrivateIPv4(host: string): boolean {
  const parts = host.split('.').map((p) => Number(p))
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b] = parts as [number, number, number, number]
  if (a === 0) return true // 0.0.0.0/8
  if (a === 10) return true // 10.0.0.0/8
  if (a === 127) return true // 回环
  if (a === 169 && b === 254) return true // 链路本地 + 云元数据 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12
  if (a === 192 && b === 168) return true // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true // 运营商级 NAT 100.64.0.0/10
  if (a === 198 && (b === 18 || b === 19)) return true // 基准测试网段
  if (a >= 224) return true // 组播与保留地址
  return false
}

function isPrivateIPv6(addr: string): boolean {
  // URL 解析器已把地址压缩成小写规范形式
  if (addr === '::' || addr === '::1') return true
  // IPv4 映射 / 兼容 / NAT64 形式一律拒绝，避免借道访问内网 IPv4
  if (addr.startsWith('::ffff:') || addr.startsWith('64:ff9b:') || /^::[0-9a-f]{1,4}:[0-9a-f]{1,4}$/.test(addr)) return true
  const first = addr.startsWith('::') ? 0 : Number.parseInt(addr.split(':')[0] ?? '', 16)
  if (!Number.isFinite(first)) return true
  if ((first & 0xfe00) === 0xfc00) return true // fc00::/7 唯一本地地址
  if ((first & 0xffc0) === 0xfe80) return true // fe80::/10 链路本地
  if ((first & 0xff00) === 0xff00) return true // 组播
  return false
}

export function checkTargetUrl(raw: string | null | undefined): UrlCheck {
  if (!raw || raw.length > 4096) {
    return { ok: false, code: 'INVALID_URL', message: 'Missing or oversized "url" parameter.' }
  }
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return { ok: false, code: 'INVALID_URL', message: 'The "url" parameter is not a valid absolute URL.' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, code: 'INVALID_URL', message: 'Only http: and https: URLs are allowed.' }
  }
  if (url.username || url.password) {
    return { ok: false, code: 'FORBIDDEN_TARGET', message: 'URLs with embedded credentials are not allowed.' }
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (!host) return { ok: false, code: 'INVALID_URL', message: 'The URL has no host.' }
  const forbidden: UrlCheck = { ok: false, code: 'FORBIDDEN_TARGET', message: 'This host is not allowed.' }

  if (host.startsWith('[')) {
    return isPrivateIPv6(host.slice(1, -1)) ? forbidden : { ok: true, url }
  }
  if (/^\d+(\.\d+){3}$/.test(host)) {
    return isPrivateIPv4(host) ? forbidden : { ok: true, url }
  }
  if (host === 'localhost' || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) return forbidden
  // 不带点的单标签主机名（router、intranet 之类）只可能是内网名字
  if (!host.includes('.')) return forbidden

  return { ok: true, url }
}
