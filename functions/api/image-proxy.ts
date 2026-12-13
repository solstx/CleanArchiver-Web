// Cloudflare Pages Function：GET /api/image-proxy?url=...
import { handleImageProxy } from '../../shared/proxy.ts'

export const onRequestGet: PagesFunction = ({ request }) => handleImageProxy(request)
