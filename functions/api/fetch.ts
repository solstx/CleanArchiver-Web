// Cloudflare Pages Function：GET /api/fetch?url=...
// 逻辑全部在 shared/proxy.ts，只用 Web 标准 API，本地 dev middleware 复用同一份。
import { handleFetch } from '../../shared/proxy.ts'

export const onRequestGet: PagesFunction = ({ request }) => handleFetch(request)
