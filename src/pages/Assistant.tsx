import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUp,
  Check,
  Copy,
  Droplets,
  Leaf,
  Plus,
  Sparkles,
  Thermometer,
  Waves,
  Wheat,
} from 'lucide-react'
import { useSensors } from '../lib/sensorContext'
import type { SensorReading } from '../lib/supabase'

type Message = {
  id: number
  role: 'assistant' | 'user'
  content: string
}

const STORAGE_KEY = 'agri-ai-chat-v2'

const suggestions = [
  {
    icon: <Droplets size={16} />,
    label: 'Should I irrigate my field today?',
    prompt: 'Analyze my latest soil moisture and tell me if I should irrigate now.',
  },
  {
    icon: <Wheat size={16} />,
    label: 'Best crops for current conditions',
    prompt: 'Based on my current temperature and humidity sensors, which crops fit best?',
  },
  {
    icon: <Leaf size={16} />,
    label: 'Check heat or disease risk',
    prompt: 'Check my recent sensor trends for heat stress or fungal disease risk.',
  },
  {
    icon: <Sparkles size={16} />,
    label: 'Summarize recent sensor trends',
    prompt: 'Summarize my recent ESP32 sensor readings and any notable trends.',
  },
]

const AGRI_KEYWORDS = [
  'farm',
  'crop',
  'soil',
  'moisture',
  'temp',
  'humidity',
  'sensor',
  'esp32',
  'dht11',
  'water',
  'irrigat',
  'fertiliz',
  'compost',
  'manure',
  'npk',
  'nitrogen',
  'phosphorus',
  'potassium',
  'ph',
  'disease',
  'fung',
  'pest',
  'insect',
  'plant',
  'leaf',
  'leaves',
  'seed',
  'harvest',
  'yield',
  'field',
  'rain',
  'weather',
  'climate',
  'season',
  'kharif',
  'rabi',
  'zaid',
  'rice',
  'wheat',
  'maize',
  'millet',
  'tomato',
  'potato',
  'cotton',
  'soybean',
  'mustard',
  'data',
  'reading',
  'trend',
  'chart',
  'alert',
  'fasal',
  'kheti',
  'kisan',
  'mitti',
  'paani',
  'sinchai',
  'khad',
  'beej',
  'nami',
  'taapman',
  'rog',
  'keeda',
  'hello',
  'hi',
  'namaste',
]

function isAgricultureTopic(text: string): boolean {
  const lower = text.toLowerCase()
  return AGRI_KEYWORDS.some((kw) => lower.includes(kw))
}

function avg(nums: Array<number | null>): number | null {
  const valid = nums.filter((n): n is number => n !== null && Number.isFinite(n))
  if (!valid.length) return null
  return Math.round((valid.reduce((s, n) => s + n, 0) / valid.length) * 10) / 10
}

function buildSensorSummaryText(readings: SensorReading[]): string {
  if (!readings.length) return 'No sensor readings recorded yet.'
  const recent = readings.slice(-24)
  const temps = recent.map((r) => r.temperature).filter((n): n is number => n !== null)
  const hums = recent.map((r) => r.humidity).filter((n): n is number => n !== null)
  const soils = recent.map((r) => r.soil_moisture).filter((n): n is number => n !== null)

  const parts: string[] = []
  if (temps.length) parts.push(`Temp ${Math.min(...temps)}–${Math.max(...temps)}°C`)
  if (hums.length) parts.push(`Humidity ${Math.min(...hums)}–${Math.max(...hums)}%`)
  if (soils.length) {
    const delta = soils[soils.length - 1] - soils[0]
    const dir = delta > 2 ? 'rising' : delta < -2 ? 'falling' : 'steady'
    parts.push(`Soil moisture ${Math.min(...soils)}–${Math.max(...soils)}% (${dir})`)
  }
  return parts.join('; ')
}

function generateLocalSensorReply(
  question: string,
  readings: SensorReading[],
  latest: SensorReading | null
): string {
  if (!isAgricultureTopic(question)) {
    return 'I am Agri AI, a dedicated Smart Agriculture Assistant. I can only help with farming, crops, soil health, irrigation, plant care, and your ESP32 farm sensor data.'
  }

  if (!latest) {
    return [
      'No ESP32 sensor readings are stored in Supabase yet.',
      '',
      '- Power on your ESP32 node and connect it via **192.168.4.1**.',
      '- Once readings arrive, ask me about irrigation, crop suitability, or sensor trends.',
    ].join('\n')
  }

  const q = question.toLowerCase()
  const recent = readings.slice(-24)
  const temp = latest.temperature
  const hum = latest.humidity
  const soil = latest.soil_moisture

  const lines: string[] = [
    `**Latest Sensor Snapshot** (${temp ?? '--'}°C · ${hum ?? '--'}% RH · ${soil ?? '--'}% Soil Moisture)`,
    '',
  ]

  if (
    q.includes('irrigat') ||
    q.includes('water') ||
    q.includes('moisture') ||
    q.includes('paani') ||
    q.includes('sinchai')
  ) {
    if (soil !== null && soil < 30) {
      lines.push(
        '- **Irrigation recommended:** Soil moisture is low (< 30%). Check root-zone dampness and irrigate during cooler morning or evening hours.'
      )
    } else if (soil !== null && soil > 75) {
      lines.push(
        '- **Hold irrigation:** Soil moisture is high (> 75%). Avoid waterlogging.'
      )
    } else {
      lines.push(
        '- **No urgent irrigation needed:** Soil moisture is in a moderate range (30–75%). Keep watching trends.'
      )
    }
  } else if (
    q.includes('crop') ||
    q.includes('fasal') ||
    q.includes('grow')
  ) {
    if (temp !== null && temp >= 25) {
      lines.push(
        '- **Warm-season fit:** Maize, Pearl Millet, Soybean, Cotton, or Rice (with high water availability).'
      )
    } else if (temp !== null && temp <= 18) {
      lines.push(
        '- **Cool-season fit:** Wheat, Chickpea, Mustard, or Potato.'
      )
    } else {
      lines.push(
        '- **Moderate-climate fit:** Maize, Tomato, Chickpea, or Groundnut.'
      )
    }
  } else {
    lines.push(
      `- **Recent trend (${recent.length} readings):** ${buildSensorSummaryText(readings)}`
    )
    if (hum !== null && hum >= 80) {
      lines.push('- **Advisory:** High humidity (>= 80%) raises fungal disease risk.')
    } else if (temp !== null && temp >= 35) {
      lines.push('- **Advisory:** High temperature (>= 35°C) increases evaporation.')
    } else {
      lines.push('- **Status:** Local sensor conditions look balanced.')
    }
  }

  return lines.join('\n')
}

function formatInlineText(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={idx}>{part.slice(1, -1)}</code>
    }
    return part
  })
}

function CleanMarkdown({ content }: { content: string }) {
  const lines = content.split('\n')
  const blocks: ReactNode[] = []
  let listItems: string[] = []
  let tableRows: string[][] = []

  const flushList = (keyPrefix: string) => {
    if (!listItems.length) return
    blocks.push(
      <ul className="gemini-list" key={`${keyPrefix}-ul`}>
        {listItems.map((item, i) => (
          <li key={i}>{formatInlineText(item)}</li>
        ))}
      </ul>
    )
    listItems = []
  }

  const flushTable = (keyPrefix: string) => {
    if (!tableRows.length) return
    const [head, ...body] = tableRows
    const cleanBody = body.filter(
      (row) => !row.every((cell) => /^[-:\s]+$/.test(cell))
    )
    blocks.push(
      <div className="gemini-table-wrap" key={`${keyPrefix}-tbl`}>
        <table className="gemini-table">
          <thead>
            <tr>
              {head.map((cell, i) => (
                <th key={i}>{formatInlineText(cell)}</th>
              ))}
            </tr>
          </thead>
          {cleanBody.length > 0 && (
            <tbody>
              {cleanBody.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx}>{formatInlineText(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}
        </table>
      </div>
    )
    tableRows = []
  }

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim()

    if (line.startsWith('|') && line.endsWith('|')) {
      flushList(`l-${index}`)
      const cells = line
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim())
      tableRows.push(cells)
      return
    }
    flushTable(`t-${index}`)

    if (/^[-*•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^([-*•]|\d+\.)\s+/, ''))
      return
    }
    flushList(`l-${index}`)

    if (!line) return

    if (line.startsWith('### ') || line.startsWith('## ')) {
      blocks.push(
        <h4 className="gemini-heading" key={`h-${index}`}>
          {formatInlineText(line.replace(/^#{2,3}\s+/, ''))}
        </h4>
      )
      return
    }

    blocks.push(<p key={`p-${index}`}>{formatInlineText(line)}</p>)
  })

  flushList('end')
  flushTable('end')

  return <div className="gemini-richtext">{blocks}</div>
}

export default function Assistant() {
  const { readings, latest } = useSensors()

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as Message[]
        if (Array.isArray(parsed)) return parsed
      }
    } catch {
      // ignore
    }
    return []
  })

  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [aiReady, setAiReady] = useState<boolean | null>(null)

  const nextIdRef = useRef(
    messages.reduce((max, item) => Math.max(max, item.id), 0) + 1
  )
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    fetch('/api/chat')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active) setAiReady(Boolean(data?.configured))
      })
      .catch(() => {
        if (active) setAiReady(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)))
    } catch {
      // ignore
    }
  }, [messages])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const sensorContext = useMemo(() => {
    const recent = readings.slice(-24)
    return {
      latest: latest
        ? {
            temperature: latest.temperature,
            humidity: latest.humidity,
            soil_moisture: latest.soil_moisture,
            recorded_at: latest.recorded_at,
            device_id: latest.device_id,
          }
        : null,
      count: recent.length,
      averages: {
        temperature: avg(recent.map((r) => r.temperature)),
        humidity: avg(recent.map((r) => r.humidity)),
        soil_moisture: avg(recent.map((r) => r.soil_moisture)),
      },
      recentSummary: buildSensorSummaryText(recent),
      recentReadings: recent.slice(-10).map((r) => ({
        temperature: r.temperature,
        humidity: r.humidity,
        soil_moisture: r.soil_moisture,
        recorded_at: r.recorded_at,
      })),
    }
  }, [readings, latest])

  const sendMessage = async (text: string) => {
    const content = text.trim()
    if (!content || sending) return

    const userMessage: Message = {
      id: nextIdRef.current++,
      role: 'user',
      content,
    }

    const updatedHistory = [...messages, userMessage]
    setMessages(updatedHistory)
    setInput('')
    setSending(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedHistory
            .slice(-12)
            .map((m) => ({ role: m.role, content: m.content })),
          sensorContext,
        }),
      })

      const contentType = response.headers.get('content-type') || ''
      let data: { ok?: boolean; reply?: string; error?: string; code?: string } = {}
      if (contentType.includes('application/json')) {
        data = (await response.json()) as {
          ok?: boolean
          reply?: string
          error?: string
          code?: string
        }
      }

      let replyText: string
      if (response.ok && data.ok && data.reply) {
        replyText = data.reply
        setAiReady(true)
      } else {
        const reason = !contentType.includes('application/json')
          ? 'Cloudflare `/api/chat` Function is not active (returned HTML instead of JSON).'
          : data.error || `AI endpoint returned HTTP ${response.status}.`
        replyText = [
          `> **AI Backend Notice:** ${reason}`,
          '',
          generateLocalSensorReply(content, readings, latest),
        ].join('\n')
      }

      setMessages((current) => [
        ...current,
        {
          id: nextIdRef.current++,
          role: 'assistant',
          content: replyText,
        },
      ])
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: nextIdRef.current++,
          role: 'assistant',
          content: generateLocalSensorReply(content, readings, latest),
        },
      ])
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void sendMessage(input)
  }

  const clearConversation = () => {
    setMessages([])
    window.localStorage.removeItem(STORAGE_KEY)
    inputRef.current?.focus()
  }

  const copyMessage = async (message: Message) => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopiedId(message.id)
      window.setTimeout(() => setCopiedId(null), 1600)
    } catch {
      setCopiedId(null)
    }
  }

  return (
    <div className="gemini-chat-layout">
      {/* Minimal status bar */}
      <div className="gemini-topbar">
        <div className="gemini-status-chip">
          <span
            className={`gemini-status-dot ${aiReady ? 'is-live' : ''}`}
          />
          <span>
            {aiReady === null
              ? 'Connecting Agri AI...'
              : aiReady
                ? 'Agri AI · Live Sensor Sync'
                : 'Agri AI · Sensor Analyzer'}
          </span>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            className="gemini-new-btn"
            onClick={clearConversation}
          >
            <Plus size={15} />
            New chat
          </button>
        )}
      </div>

      {/* Single scrollable conversation thread */}
      <div className="gemini-thread">
        {messages.length === 0 ? (
          <div className="gemini-welcome">
            <div className="gemini-hero-orb">
              <Sparkles size={28} />
            </div>

            <h2>
              Hello, <span>Farmer</span>
            </h2>
            <p>
              Ask anything about your crops, irrigation, soil health, or live
              ESP32 field readings.
            </p>

            {latest && (
              <div className="gemini-sensor-strip">
                <span>
                  <Thermometer size={13} /> {latest.temperature ?? '--'}°C
                </span>
                <span>
                  <Droplets size={13} /> {latest.humidity ?? '--'}%
                </span>
                <span>
                  <Waves size={13} /> {latest.soil_moisture ?? '--'}% soil
                </span>
              </div>
            )}

            <div className="gemini-prompts">
              {suggestions.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="gemini-prompt-chip"
                  onClick={() => void sendMessage(item.prompt)}
                >
                  <span className="gemini-prompt-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="gemini-messages">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`gemini-msg gemini-msg-${message.role}`}
              >
                {message.role === 'assistant' ? (
                  <>
                    <div className="gemini-avatar">
                      <Sparkles size={16} />
                    </div>
                    <div className="gemini-answer">
                      <CleanMarkdown content={message.content} />
                      <button
                        type="button"
                        className="gemini-copy-btn"
                        onClick={() => void copyMessage(message)}
                        title="Copy answer"
                        aria-label="Copy answer"
                      >
                        {copiedId === message.id ? (
                          <Check size={13} />
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="gemini-user-pill">{message.content}</div>
                )}
              </div>
            ))}

            {sending && (
              <div className="gemini-msg gemini-msg-assistant">
                <div className="gemini-avatar is-thinking">
                  <Sparkles size={16} />
                </div>
                <div className="gemini-thinking">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Pinned Gemini-style floating input pill */}
      <div className="gemini-composer-wrap">
        <form className="gemini-composer" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask Agri AI about your farm or sensor data..."
            aria-label="Ask Agri AI"
            maxLength={2000}
            disabled={sending}
          />
          <button
            type="submit"
            className="gemini-send-btn"
            disabled={!input.trim() || sending}
            aria-label="Send"
          >
            <ArrowUp size={19} />
          </button>
        </form>
        <p className="gemini-footnote">
          Agri AI focuses strictly on farming &amp; your local ESP32 sensor
          data.
        </p>
      </div>
    </div>
  )
}
