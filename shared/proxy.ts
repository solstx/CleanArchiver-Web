/**
 * 抓取代理的全部逻辑：/api/fetch 与 /api/image-proxy。
 *
 * 只使用 Web 标准 API（fetch、URL、Headers、Response、TextDecoder、Uint8Array、AbortController），
 * 没有任何 node:* 模块、Buffer 或 jsdom。因此同一份代码既跑在 Cloudflare Pages Functions 上，
 * 也被 vite.config.ts 的 dev middleware 直接复用（Node 18+ 自带这些全局对象）。
 *
 * 后端只做一件事：替浏览器绕过 CORS 把原始 HTML / 图片拿回来。
 * DOM 解析、Readability、清洗、转换全部在浏览器端完成。
 */

import { decodeHtml } from './charset.ts'
import { checkTargetUrl } from './ssrf.ts'

const TIMEOUT_MS = 15_000
const MAX_HTML_BYTES = 8 * 1024 * 1024
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_REDIRECTS = 5

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const ACCEPT_LANGUAGE = 'zh-CN,zh;q=0.9,en;q=0.8'

/** 这些状态码几乎都意味着「站点不欢迎自动抓取」，统一归为 BLOCKED_BY_SITE */
const BLOCKED_STATUSES = new Set([401, 403, 429, 451, 503])
const CHALLENGE_TITLE = /<title[^>]*>[^<]*(just a moment|attention required|access denied|verify you are human|are you a robot|client challenge|checking your browser|security check|pardon our interruption|安全验证|人机验证|访问验证|滑动验证)/i

export type ProxyErrorCode =
  | 'INVALID_URL'
  | 'FORBIDDEN_TARGET'
  | 'CROSS_SITE_FORBIDDEN'
  | 'METHOD_NOT_ALLOWED'
  | 'BLOCKED_BY_SITE'
  | 'TIMEOUT'
  | 'UPSTREAM_ERROR'
  | 'NOT_HTML'
  | 'NOT_IMAGE'
  | 'TOO_LARGE'

class ProxyError extends Error {
  code: ProxyErrorCode
  httpStatus: number
  upstreamStatus: number
  constructor(code: ProxyErrorCode, message: string, httpStatus = 422, upstreamStatus = 0) {
    super(message)
    this.code = code
    this.httpStatus = httpStatus
    this.upstreamStatus = upstreamStatus
  }
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function errorResponse(err: unknown): Response {
  if (err instanceof ProxyError) {
    return json({ error: { code: err.code, message: err.message }, status: err.upstreamStatus }, err.httpStatus)
  }
  const aborted = err instanceof Error && err.name === 'AbortError'
  return aborted
    ? json({ error: { code: 'TIMEOUT', message: 'The site did not respond within 15 seconds.' }, status: 0 }, 422)
    : json({ error: { code: 'UPSTREAM_ERROR', message: 'Could not reach the site.' }, status: 0 }, 422)
}

/**
 * 只服务本站页面发起的请求：别的网站想把这里当免费代理来盗用时，
 * 浏览器会带上 Sec-Fetch-Site: cross-site，直接拒绝。
 */
function guard(request: Request): void {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    throw new ProxyError('METHOD_NOT_ALLOWED', 'Only GET is supported.', 405)
  }
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    throw new ProxyError('CROSS_SITE_FORBIDDEN', 'This endpoint only serves its own site.', 403)
  }
}

function targetOf(request: Request): URL {
  const check = checkTargetUrl(new URL(request.url).searchParams.get('url'))
  if (!check.ok) throw new ProxyError(check.code, check.message, check.code === 'INVALID_URL' ? 400 : 403)
  return check.url
}

/**
 * 手动跟随重定向，每一跳都重新做 SSRF 校验。
 * 否则一个公网地址可以用 302 把请求带到 127.0.0.1 或云元数据地址。
 */
async function safeFetch(start: URL, headers: Record<string, string>, signal: AbortSignal): Promise<{ response: Response; finalUrl: URL }> {
  let current = start
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(current.href, { method: 'GET', headers, redirect: 'manual', signal })
    const location = response.headers.get('Location')
    if (response.status >= 300 && response.status < 400 && location) {
      let next: URL
      try {
        next = new URL(location, current)
      } catch {
        throw new ProxyError('UPSTREAM_ERROR', 'The site returned an invalid redirect.', 422, response.status)
      }
      const check = checkTargetUrl(next.href)
      if (!check.ok) throw new ProxyError('FORBIDDEN_TARGET', 'The site redirected to a host that is not allowed.', 403, response.status)
      await response.body?.cancel()
      current = check.url
      continue
    }
    return { response, finalUrl: current }
  }
  throw new ProxyError('UPSTREAM_ERROR', 'Too many redirects.')
}

/** 边读边计数，超过上限立即停止，避免把超大响应整个读进内存。超限返回 null。 */
async function readCapped(response: Response, maxBytes: number): Promise<Uint8Array | null> {
  const declared = Number(response.headers.get('Content-Length') ?? '')
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel()
    return null
  }
  if (!response.body) {
    const whole = new Uint8Array(await response.arrayBuffer())
    return whole.byteLength > maxBytes ? null : whole
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const result = await reader.read()
    if (result.done) break
    const chunk = result.value as Uint8Array | undefined
    if (!chunk) continue
    total += chunk.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      return null
    }
    chunks.push(chunk)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await run(controller.signal)
  } finally {
    clearTimeout(timer)
  }
}

/** GET /api/fetch?url=... → { html, finalUrl, status } */
export async function handleFetch(request: Request): Promise<Response> {
  try {
    guard(request)
    const target = targetOf(request)

    return await withTimeout(async (signal) => {
      const { response, finalUrl } = await safeFetch(
        target,
        {
          'User-Agent': USER_AGENT,
          'Accept-Language': ACCEPT_LANGUAGE,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal,
      )

      if (BLOCKED_STATUSES.has(response.status)) {
        await response.body?.cancel()
        throw new ProxyError('BLOCKED_BY_SITE', `The site refused the request (HTTP ${response.status}).`, 422, response.status)
      }
      if (!response.ok) {
        await response.body?.cancel()
        throw new ProxyError('UPSTREAM_ERROR', `The site answered with HTTP ${response.status}.`, 422, response.status)
      }

      const contentType = response.headers.get('Content-Type')
      if (contentType && !/text\/html|application\/xhtml\+xml|text\/plain|application\/xml|text\/xml/i.test(contentType)) {
        await response.body?.cancel()
        throw new ProxyError('NOT_HTML', `This address is not a web page (${contentType.split(';')[0]}).`, 422, response.status)
      }

      const bytes = await readCapped(response, MAX_HTML_BYTES)
      if (!bytes) throw new ProxyError('TOO_LARGE', 'The page is larger than 8 MB.', 422, response.status)

      const { html } = decodeHtml(bytes, contentType)
      // 状态码是 200、内容却是一张人机验证页
      if (html.length < 40_000 && CHALLENGE_TITLE.test(html)) {
        throw new ProxyError('BLOCKED_BY_SITE', 'The site answered with a verification page.', 422, response.status)
      }

      return json({ html, finalUrl: finalUrl.href, status: response.status }, 200)
    })
  } catch (err) {
    return errorResponse(err)
  }
}

/** GET /api/image-proxy?url=... → 图片二进制 */
export async function handleImageProxy(request: Request): Promise<Response> {
  try {
    guard(request)
    const target = targetOf(request)

    return await withTimeout(async (signal) => {
      const { response } = await safeFetch(
        target,
        {
          'User-Agent': USER_AGENT,
          'Accept-Language': ACCEPT_LANGUAGE,
          Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
          // 把 Referer 设为图片自己的站点，绝大多数防盗链都认这个
          Referer: `${target.origin}/`,
        },
        signal,
      )

      if (!response.ok) {
        await response.body?.cancel()
        throw new ProxyError('UPSTREAM_ERROR', `The image host answered with HTTP ${response.status}.`, 422, response.status)
      }
      const contentType = response.headers.get('Content-Type') ?? ''
      if (!contentType.toLowerCase().startsWith('image/')) {
        await response.body?.cancel()
        throw new ProxyError('NOT_IMAGE', 'The address did not return an image.', 422, response.status)
      }

      // 为了可靠地执行 5 MB 上限，这里读完再原样返回字节；内容本身不做任何改动
      const bytes = await readCapped(response, MAX_IMAGE_BYTES)
      if (!bytes) throw new ProxyError('TOO_LARGE', 'The image is larger than 5 MB.', 422, response.status)

      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(bytes.byteLength),
          'Cache-Control': 'public, max-age=86400',
          'X-Content-Type-Options': 'nosniff',
          // SVG 可以内嵌脚本：有人直接在地址栏打开代理后的 SVG 时，这条策略让脚本无法在本站源下执行
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        },
      })
    })
  } catch (err) {
    return errorResponse(err)
  }
}
