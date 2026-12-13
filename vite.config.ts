import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { handleFetch, handleImageProxy } from './shared/proxy.ts'

const ROUTES: Record<string, (request: Request) => Promise<Response>> = {
  '/api/fetch': handleFetch,
  '/api/image-proxy': handleImageProxy,
}

/**
 * 本地开发用的轻量代理：让 `npm run dev` / `npm run preview` 下的 /api/fetch 与 /api/image-proxy
 * 直接跑通，无需 wrangler。它调用的就是线上 Pages Functions 使用的同一份 shared/proxy.ts
 * （同样的 SSRF 校验、超时、编码检测），只负责在 Node 的 req/res 与 Web 标准 Request/Response 之间转换。
 */
function localApi(): Plugin {
  const middleware: Connect.NextHandleFunction = (req: IncomingMessage, res: ServerResponse, next) => {
    const path = (req.url ?? '').split('?')[0] ?? ''
    const handler = ROUTES[path]
    if (!handler) return next()

    const headers = new Headers()
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') headers.set(key, value)
    }
    const request = new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, { method: req.method, headers })

    handler(request)
      .then(async (response) => {
        res.statusCode = response.status
        response.headers.forEach((value, key) => res.setHeader(key, value))
        res.end(new Uint8Array(await response.arrayBuffer()))
      })
      .catch(next)
  }

  return {
    name: 'cleanarchiver:local-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default defineConfig({
  plugins: [react(), localApi()],
  build: { outDir: 'dist', target: 'es2020' },
})
