// Optional Supabase Edge Function for Agri AI Chat
// Deploy with: supabase functions deploy agri-chat
// Set secret: supabase secrets set OPENAI_API_KEY=... (or GROQ_API_KEY=...)

import { handleChatRequest } from '../../../server/chatService.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

declare const Deno: {
  serve: (handler: (req: Request) => Promise<Response> | Response) => void
  env: { toObject: () => Record<string, string | undefined> }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const response = await handleChatRequest(req, Deno.env.toObject())
  const headers = new Headers(response.headers)
  for (const [k, v] of Object.entries(corsHeaders)) {
    headers.set(k, v)
  }

  return new Response(response.body, {
    status: response.status,
    headers,
  })
})
