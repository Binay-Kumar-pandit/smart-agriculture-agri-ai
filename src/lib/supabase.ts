import { createClient } from '@supabase/supabase-js'

export interface SensorReading {
  id: number
  device_id: string | null
  temperature: number | null
  humidity: number | null
  soil_moisture: number | null
  soil_moisture_raw: number | null
  recorded_at: string
}

const cleanEnv = (value: string | undefined) =>
  value?.trim().replace(/^['"]|['"]$/g, '') || ''

const supabaseUrl = cleanEnv(import.meta.env.VITE_SUPABASE_URL)
const supabaseKey = cleanEnv(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
