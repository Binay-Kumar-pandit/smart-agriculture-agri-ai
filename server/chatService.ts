export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface SensorContextReading {
  temperature: number | null
  humidity: number | null
  soil_moisture: number | null
  recorded_at: string
}

export interface SensorContextPayload {
  latest: {
    temperature: number | null
    humidity: number | null
    soil_moisture: number | null
    recorded_at: string
    device_id?: string | null
  } | null
  count: number
  averages: {
    temperature: number | null
    humidity: number | null
    soil_moisture: number | null
  }
  recentSummary: string
  recentReadings?: SensorContextReading[]
}

interface ProviderConfig {
  name: 'groq' | 'openai' | 'openrouter' | 'custom'
  apiKey: string
  endpoint: string
  model: string
}

const GROQ_MODEL_FALLBACKS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'qwen/qwen3.8-27b',
]

export function getAiProviderConfig(
  env: Record<string, string | undefined>
): ProviderConfig | null {
  const explicitOpenAi = env.OPENAI_API_KEY?.trim()
  const explicitGroq = env.GROQ_API_KEY?.trim()
  const explicitOpenRouter = env.OPENROUTER_API_KEY?.trim()
  const customKey = env.AI_API_KEY?.trim()

  if (env.AI_BASE_URL && (customKey || explicitOpenAi || explicitGroq)) {
    return {
      name: 'custom',
      apiKey: customKey || explicitOpenAi || explicitGroq || '',
      endpoint: env.AI_BASE_URL,
      model: env.AI_MODEL || 'gpt-4o-mini',
    }
  }

  if (explicitGroq || explicitOpenAi?.startsWith('gsk_')) {
    return {
      name: 'groq',
      apiKey: explicitGroq || explicitOpenAi || '',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      model: env.GROQ_MODEL || env.AI_MODEL || 'openai/gpt-oss-120b',
    }
  }

  if (explicitOpenRouter || explicitOpenAi?.startsWith('sk-or-')) {
    return {
      name: 'openrouter',
      apiKey: explicitOpenRouter || explicitOpenAi || '',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      model:
        env.OPENROUTER_MODEL ||
        env.AI_MODEL ||
        'meta-llama/llama-3.3-70b-instruct:free',
    }
  }

  if (explicitOpenAi) {
    return {
      name: 'openai',
      apiKey: explicitOpenAi,
      endpoint: 'https://api.openai.com/v1/chat/completions',
      model: env.OPENAI_MODEL || env.AI_MODEL || 'gpt-4o-mini',
    }
  }

  return null
}

function buildSystemPrompt(sensorContext?: SensorContextPayload): string {
  const lines = [
    'You are Agri AI, a strictly focused Smart Agriculture & Farm Telemetry Assistant.',
    '',
    'STRICT DOMAIN BOUNDARY (MANDATORY):',
    '- You ONLY answer questions about agriculture, farming, crops, irrigation, soil health, fertilizers/NPK, plant pests/diseases, agricultural microclimate, ESP32 farm sensors, and analyzing the farm sensor readings provided below.',
    '- If the user asks about ANYTHING outside agriculture or their farm sensor data (such as coding, general chat, jokes, movies, sports, politics, finance, math/science homework unrelated to farming, or general knowledge), you MUST politely refuse and state: "I am Agri AI, a dedicated Smart Agriculture Assistant. I can only help with farming, crops, soil health, irrigation, and your farm sensor data." (translate this refusal into Hindi/Hinglish if the user wrote in Hindi/Hinglish). Do NOT answer the off-topic question even partially.',
    '',
    'DATA & ACCURACY RULES:',
    '1. Ground every sensor claim ONLY in the real local ESP32 readings provided below. Never invent or guess sensor values.',
    '2. Clearly distinguish local ESP32 sensor readings from external weather forecasts (you do not have external weather forecast data).',
    '3. Keep responses professional, well-structured, concise, and actionable. Reply in the same language the user uses (English, Hindi, or Hinglish).',
    '4. Remind farmers to verify root-zone moisture physically or use a certified soil lab test before major chemical/fertilizer interventions.',
  ]

  if (sensorContext?.latest) {
    const l = sensorContext.latest
    lines.push(
      '',
      'LIVE LOCAL ESP32 SENSOR DATA (Supabase public.sensor_readings):',
      `- Latest reading (${l.recorded_at}, device: ${l.device_id || 'esp32'}): Temperature = ${l.temperature ?? 'N/A'}°C, Air Humidity = ${l.humidity ?? 'N/A'}%, Soil Moisture = ${l.soil_moisture ?? 'N/A'}%`,
      `- Recent history (${sensorContext.count} readings): Avg Temp = ${sensorContext.averages.temperature ?? 'N/A'}°C, Avg Humidity = ${sensorContext.averages.humidity ?? 'N/A'}%, Avg Soil Moisture = ${sensorContext.averages.soil_moisture ?? 'N/A'}%`,
      sensorContext.recentSummary ? `- Trend summary: ${sensorContext.recentSummary}` : ''
    )

    if (
      Array.isArray(sensorContext.recentReadings) &&
      sensorContext.recentReadings.length > 0
    ) {
      lines.push('- Most recent chronological samples:')
      for (const r of sensorContext.recentReadings.slice(-10)) {
        lines.push(
          `  * ${r.recorded_at}: Temp=${r.temperature ?? '--'}°C, Humidity=${r.humidity ?? '--'}%, Soil=${r.soil_moisture ?? '--'}%`
        )
      }
    }
  } else {
    lines.push(
      '',
      'LIVE LOCAL ESP32 SENSOR DATA: No sensor readings are available in Supabase yet. Inform the user transparently if they ask about their current farm readings.'
    )
  }

  return lines.filter(Boolean).join('\n')
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  })
}

async function callUpstreamChat(
  provider: ProviderConfig,
  model: string,
  systemPrompt: string,
  messages: ChatTurn[]
) {
  const payload: Record<string, unknown> = {
    model,
    temperature: 0.35,
    max_tokens: 1600,
    messages: [
      {
        role: 'system',
        content: systemPrompt,
      },
      ...messages,
    ],
  }

  if (provider.name === 'groq' && model.startsWith('openai/gpt-oss-')) {
    payload.reasoning_effort = 'low'
  }

  const upstream = await fetch(provider.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify(payload),
  })

  const data = (await upstream.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>
    error?: { message?: string; code?: string }
  }

  return { upstream, data }
}

export async function handleChatRequest(
  request: Request,
  env: Record<string, string | undefined>
): Promise<Response> {
  const provider = getAiProviderConfig(env)

  if (request.method === 'GET') {
    return jsonResponse({
      ok: true,
      configured: Boolean(provider),
      provider: provider?.name ?? null,
      model: provider?.model ?? null,
    })
  }

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405)
  }

  if (!provider) {
    return jsonResponse(
      {
        ok: false,
        configured: false,
        code: 'AI_KEY_MISSING',
        error:
          'No OPENAI_API_KEY or GROQ_API_KEY is configured on the server.',
      },
      503
    )
  }

  let body: {
    messages?: ChatTurn[]
    sensorContext?: SensorContextPayload
  }

  try {
    body = (await request.json()) as {
      messages?: ChatTurn[]
      sensorContext?: SensorContextPayload
    }
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400)
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : []
  const sanitizedMessages = rawMessages
    .filter(
      (msg): msg is ChatTurn =>
        Boolean(msg) &&
        (msg.role === 'user' || msg.role === 'assistant') &&
        typeof msg.content === 'string' &&
        msg.content.trim().length > 0
    )
    .slice(-12)
    .map((msg) => ({
      role: msg.role,
      content: msg.content.trim().slice(0, 2000),
    }))

  if (sanitizedMessages.length === 0) {
    return jsonResponse(
      { ok: false, error: 'At least one message is required.' },
      400
    )
  }

  const systemPrompt = buildSystemPrompt(body.sensorContext)
  const candidates =
    provider.name === 'groq'
      ? Array.from(new Set([provider.model, ...GROQ_MODEL_FALLBACKS]))
      : [provider.model]

  try {
    let lastError = 'AI request failed.'
    let lastStatus = 502

    for (const candidateModel of candidates) {
      const { upstream, data } = await callUpstreamChat(
        provider,
        candidateModel,
        systemPrompt,
        sanitizedMessages
      )

      if (upstream.ok) {
        const reply = data.choices?.[0]?.message?.content?.trim()
        if (reply) {
          return jsonResponse({
            ok: true,
            configured: true,
            provider: provider.name,
            model: candidateModel,
            reply,
          })
        }
        lastError = 'AI provider returned an empty response.'
        lastStatus = 502
        continue
      }

      lastError =
        data.error?.message ||
        `Upstream ${provider.name} API returned status ${upstream.status}.`
      lastStatus =
        upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502

      const isModelIssue =
        upstream.status === 404 ||
        data.error?.code === 'model_not_found' ||
        data.error?.code === 'model_decommissioned'

      if (!isModelIssue) {
        break
      }
    }

    return jsonResponse(
      {
        ok: false,
        configured: true,
        provider: provider.name,
        error: lastError,
      },
      lastStatus
    )
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        configured: true,
        error:
          err instanceof Error
            ? err.message
            : 'Failed to contact AI provider.',
      },
      502
    )
  }
}
