import { handleChatRequest } from './server/chatService'

interface AssetsFetcher {
  fetch: (request: Request) => Promise<Response>
}

interface WorkerEnv {
  ASSETS?: AssetsFetcher
  [key: string]: unknown
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/chat') {
      const stringEnv: Record<string, string | undefined> = {}
      for (const [key, value] of Object.entries(env)) {
        if (typeof value === 'string') {
          stringEnv[key] = value
        }
      }
      return handleChatRequest(request, stringEnv)
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request)
    }

    return new Response('Not found', { status: 404 })
  },
}
