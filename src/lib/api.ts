import { API_FETCH } from '../config'

export type AppErrorCode =
  | 'INVALID_URL'
  | 'FORBIDDEN_TARGET'
  | 'BLOCKED_BY_SITE'
  | 'TIMEOUT'
  | 'UPSTREAM_ERROR'
  | 'NOT_HTML'
  | 'TOO_LARGE'
  | 'PROXY_UNAVAILABLE'
  | 'EMPTY_CONTENT'
  | 'FILE_TOO_LARGE'
  | 'FILE_READ'

const KNOWN: AppErrorCode[] = ['INVALID_URL', 'FORBIDDEN_TARGET', 'BLOCKED_BY_SITE', 'TIMEOUT', 'UPSTREAM_ERROR', 'NOT_HTML', 'TOO_LARGE']

export class AppError extends Error {
  code: AppErrorCode
  constructor(code: AppErrorCode) {
    super(code)
    this.code = code
  }
}

export interface FetchedPage {
  html: string
  finalUrl: string
  status: number
}

/** 让用户少打几个字：没写协议时默认 https */
export function normalizeUrlInput(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname.includes('.')) return null
    return url.href
  } catch {
    return null
  }
}

/** 通过 /api/fetch 取回原始 HTML。所有失败都转成带错误码的 AppError，由界面决定怎么提示。 */
export async function fetchPage(url: string, signal?: AbortSignal): Promise<FetchedPage> {
  let response: Response
  try {
    response = await fetch(`${API_FETCH}?url=${encodeURIComponent(url)}`, { signal, headers: { Accept: 'application/json' } })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new AppError('PROXY_UNAVAILABLE')
  }

  let data: unknown
  try {
    data = await response.json()
  } catch {
    // 拿到的不是 JSON：多半是部署在没有 Functions 的静态托管上
    throw new AppError('PROXY_UNAVAILABLE')
  }

  if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>
    if (response.ok && typeof record.html === 'string' && typeof record.finalUrl === 'string') {
      return { html: record.html, finalUrl: record.finalUrl, status: typeof record.status === 'number' ? record.status : 200 }
    }
    const code = (record.error as { code?: unknown } | undefined)?.code
    if (typeof code === 'string' && (KNOWN as string[]).includes(code)) throw new AppError(code as AppErrorCode)
  }
  throw new AppError('UPSTREAM_ERROR')
}
