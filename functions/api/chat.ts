import { handleChatRequest } from '../../server/chatService'

interface PagesContext {
  request: Request
  env: Record<string, string | undefined>
}

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  return handleChatRequest(context.request, context.env)
}

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  return handleChatRequest(context.request, context.env)
}
