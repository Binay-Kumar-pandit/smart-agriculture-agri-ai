import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { handleChatRequest } from './server/chatService.ts'

async function readNodeBody(req: IncomingMessage): Promise<string> {
  const chunks: Uint8Array[] = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function attachChatMiddleware(
  middlewares: {
    use: (
      path: string,
      handler: (
        req: IncomingMessage,
        res: ServerResponse,
        next: () => void
      ) => void
    ) => void
  },
  getEnv: () => Record<string, string | undefined>
) {
  middlewares.use('/api/chat', (req, res, next) => {
    const method = req.method || 'GET'
    if (method !== 'GET' && method !== 'POST') {
      next()
      return
    }

    void (async () => {
      try {
        const body = method === 'POST' ? await readNodeBody(req) : undefined
        const webReq = new Request('http://localhost/api/chat', {
          method,
          headers: {
            'content-type': req.headers['content-type'] || 'application/json',
          },
          body,
        })
        const webRes = await handleChatRequest(webReq, getEnv())
        res.statusCode = webRes.status
        webRes.headers.forEach((value, key) => {
          res.setHeader(key, value)
        })
        res.end(await webRes.text())
      } catch (err) {
        res.statusCode = 500
        res.setHeader('Content-Type', 'application/json')
        res.end(
          JSON.stringify({
            ok: false,
            error: err instanceof Error ? err.message : 'Server error',
          })
        )
      }
    })()
  })
}

function agriAiServerPlugin(mode: string): Plugin {
  const getEnv = () => ({
    ...process.env,
    ...loadEnv(mode, process.cwd(), ''),
  })

  return {
    name: 'agri-ai-api',
    configureServer(server) {
      attachChatMiddleware(server.middlewares, getEnv)
    },
    configurePreviewServer(server) {
      attachChatMiddleware(server.middlewares, getEnv)
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), agriAiServerPlugin(mode)],
}))
