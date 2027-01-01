import { createContext, useContext } from 'react'
import type { SensorReading } from './supabase'

export type EnvironmentType =
  | 'waiting'
  | 'hot'
  | 'fog'
  | 'thirsty'
  | 'dry'
  | 'cool'
  | 'fresh'

export interface EnvironmentState {
  type: EnvironmentType
  title: string
  subtitle: string
  advice: string
  badge: string
}

export interface SensorAlert {
  id: string
  severity: 'warning' | 'info'
  title: string
  detail: string
}

export interface SensorContextValue {
  readings: SensorReading[]
  latest: SensorReading | null
  loading: boolean
  refreshing: boolean
  error: string
  connected: boolean
  esp32Online: boolean
  realtimeStatus: 'idle' | 'subscribed' | 'error'
  lastSyncedAt: string | null
  environment: EnvironmentState
  alerts: SensorAlert[]
  refresh: () => Promise<void>
}

export const SensorContext = createContext<SensorContextValue | null>(null)

export function useSensors() {
  const ctx = useContext(SensorContext)
  if (!ctx) {
    throw new Error('useSensors must be used inside SensorProvider')
  }
  return ctx
}

export function analyzeEnvironment(
  latest: SensorReading | null
): EnvironmentState {
  if (!latest) {
    return {
      type: 'waiting',
      title: 'Your field is waiting',
      subtitle: 'Waiting for ESP32 sensor readings',
      advice:
        'Connect your ESP32 (DHT11 + capacitive soil moisture sensor) to upload readings to Supabase every minute.',
      badge: 'Awaiting local sensor stream',
    }
  }

  if (latest.temperature !== null && latest.temperature >= 35) {
    return {
      type: 'hot',
      title: 'A hot day in your field',
      subtitle: `High sensor temperature (${latest.temperature}°C)`,
      advice:
        'Local temperature sensor indicates heat stress risk. Check soil moisture regularly and schedule irrigation during cooler hours to reduce evaporation.',
      badge: 'Local sensor: High temperature',
    }
  }

  if (latest.humidity !== null && latest.humidity >= 80) {
    return {
      type: 'fog',
      title: 'A humid atmosphere',
      subtitle: `High air humidity (${latest.humidity}%)`,
      advice:
        'Local humidity sensor reads high moisture in the air. Inspect crops for fungal or mildew symptoms and avoid overhead watering late in the day.',
      badge: 'Local sensor: High humidity',
    }
  }

  if (latest.soil_moisture !== null && latest.soil_moisture < 30) {
    return {
      type: 'thirsty',
      title: 'Your soil looks dry',
      subtitle: `Low soil moisture (${latest.soil_moisture}%)`,
      advice:
        'Capacitive soil sensor reads low moisture near the root zone. Verify soil dampness physically and plan irrigation according to your crop stage.',
      badge: 'Local sensor: Low soil moisture',
    }
  }

  if (latest.humidity !== null && latest.humidity < 35) {
    return {
      type: 'dry',
      title: 'Clear and dry conditions',
      subtitle: `Low air humidity (${latest.humidity}%)`,
      advice:
        'Local air humidity is low, which increases plant transpiration. Keep an eye on soil moisture depletion over the next few hours.',
      badge: 'Local sensor: Dry air',
    }
  }

  if (latest.temperature !== null && latest.temperature <= 15) {
    return {
      type: 'cool',
      title: 'Cool field conditions',
      subtitle: `Lower temperature (${latest.temperature}°C)`,
      advice:
        'Local sensor shows cool conditions. Germination and growth rates may slow for warm-season crops; protect cold-sensitive seedlings if needed.',
      badge: 'Local sensor: Cool air',
    }
  }

  return {
    type: 'fresh',
    title: 'A fresh green environment',
    subtitle: 'Balanced local sensor readings',
    advice:
      'Local temperature, humidity, and soil moisture readings are within moderate ranges. Continue routine monitoring for gradual shifts.',
    badge: 'Local sensor: Balanced conditions',
  }
}

export function buildAlerts(
  latest: SensorReading | null,
  error: string,
  configured: boolean,
  lastSyncedAt: string | null
): SensorAlert[] {
  const list: SensorAlert[] = []

  if (!configured) {
    list.push({
      id: 'supabase-missing',
      severity: 'warning',
      title: 'Supabase not configured',
      detail:
        'Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
    })
    return list
  }

  if (error) {
    list.push({
      id: 'db-error',
      severity: 'warning',
      title: 'Database query issue',
      detail: error,
    })
  }

  if (!latest) {
    list.push({
      id: 'no-readings',
      severity: 'info',
      title: 'Waiting for first sensor reading',
      detail: 'No rows found in sensor_readings yet.',
    })
    return list
  }

  if (latest.soil_moisture !== null && latest.soil_moisture < 30) {
    list.push({
      id: 'low-moisture',
      severity: 'warning',
      title: `Low soil moisture (${latest.soil_moisture}%)`,
      detail: 'Root zone moisture is below 30%. Check irrigation schedule.',
    })
  }

  if (latest.temperature !== null && latest.temperature >= 35) {
    list.push({
      id: 'high-temp',
      severity: 'warning',
      title: `High temperature (${latest.temperature}°C)`,
      detail: 'Sensor reading >= 35°C. Watch for crop heat stress.',
    })
  }

  if (latest.humidity !== null && latest.humidity >= 80) {
    list.push({
      id: 'high-humidity',
      severity: 'warning',
      title: `High humidity (${latest.humidity}%)`,
      detail: 'Humidity >= 80% can raise fungal disease pressure.',
    })
  }

  if (lastSyncedAt) {
    const ageMs =
      new Date(lastSyncedAt).getTime() - new Date(latest.recorded_at).getTime()
    if (Number.isFinite(ageMs) && ageMs > 5 * 60 * 1000) {
      const mins = Math.round(ageMs / 60000)
      const ageLabel =
        mins >= 60 ? `${Math.round(mins / 60)} hr ago` : `${mins} min ago`
      list.push({
        id: 'stale-sensor',
        severity: 'info',
        title: 'ESP32 upload paused',
        detail: `Last sensor reading was recorded ${ageLabel}.`,
      })
    }
  }

  if (list.length === 0) {
    list.push({
      id: 'all-normal',
      severity: 'info',
      title: 'All sensor metrics nominal',
      detail: `Temp ${latest.temperature ?? '--'}°C · Humidity ${latest.humidity ?? '--'}% · Soil ${latest.soil_moisture ?? '--'}%`,
    })
  }

  return list
}
