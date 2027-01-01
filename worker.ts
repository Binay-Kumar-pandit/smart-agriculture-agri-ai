import { handleChatRequest } from './server/chatService'

interface AssetsFetcher {
  fetch: (request: Request) => Promise<Response>
}

interface SecretStoreBinding {
  get: () => Promise<string>
}

interface WorkerEnv {
  ASSETS?: AssetsFetcher
  [key: string]: unknown
}

const AI_ENV_KEYS = [
  'GROQ_API_KEY',
  'VITE_GROQ_API_KEY',
  'GROQ_MODEL',
  'OPENAI_API_KEY',
  'OPENAI_MODEL',
  'OPENROUTER_API_KEY',
  'OPENROUTER_MODEL',
  'AI_API_KEY',
  'AI_BASE_URL',
  'AI_MODEL',
] as const

async function resolveEnvStrings(
  env: WorkerEnv
): Promise<Record<string, string | undefined>> {
  const resolved: Record<string, string | undefined> = {}

  for (const key of AI_ENV_KEYS) {
    const raw = env[key]
    if (typeof raw === 'string') {
      resolved[key] = raw
    } else if (
      raw &&
      typeof raw === 'object' &&
      'get' in raw &&
      typeof (raw as SecretStoreBinding).get === 'function'
    ) {
      try {
        resolved[key] = await (raw as SecretStoreBinding).get()
      } catch {
        // Ignore inaccessible secret binding
      }
    }
  }

  return resolved
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/chat') {
      const stringEnv = await resolveEnvStrings(env)
      const response = await handleChatRequest(request, stringEnv)

      if (request.method === 'GET') {
        const body = (await response.json()) as Record<string, unknown>
        return new Response(
          JSON.stringify({
            ...body,
            diag: {
              envKeys: Object.keys(env),
              groqType: typeof env.GROQ_API_KEY,
              hasGroq: Boolean(env.GROQ_API_KEY),
            },
          }),
          {
            status: response.status,
            headers: response.headers,
          }
        )
      }

      return response
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request)
    }

    return new Response('Not found', { status: 404 })
  },
}
