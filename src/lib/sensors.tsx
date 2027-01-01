import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  isSupabaseConfigured,
  supabase,
  type SensorReading,
} from './supabase'
import {
  analyzeEnvironment,
  buildAlerts,
  SensorContext,
  type SensorContextValue,
} from './sensorContext'

export function SensorProvider({ children }: { children: ReactNode }) {
  const [readings, setReadings] = useState<SensorReading[]>([])
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [error, setError] = useState<string>(
    isSupabaseConfigured
      ? ''
      : 'Supabase is not configured. Check your .env.local file.'
  )
  const [connected, setConnected] = useState<boolean>(false)
  const [realtimeStatus, setRealtimeStatus] = useState<
    'idle' | 'subscribed' | 'error'
  >('idle')
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 15000)
    return () => window.clearInterval(timer)
  }, [])

  const fetchReadings = useCallback(async (isManual = false) => {
    const client = supabase
    if (!client) {
      setConnected(false)
      setLoading(false)
      setRefreshing(false)
      setError('Supabase is not configured. Check your .env.local file.')
      return
    }

    if (isManual) setRefreshing(true)

    try {
      const { data, error: queryError } = await client
        .from('sensor_readings')
        .select(
          'id, device_id, temperature, humidity, soil_moisture, soil_moisture_raw, recorded_at'
        )
        .order('recorded_at', { ascending: false })
        .limit(100)

      if (queryError) throw queryError

      setReadings(((data ?? []) as SensorReading[]).slice().reverse())
      setConnected(true)
      setError('')
      setLastSyncedAt(new Date().toISOString())
    } catch (err) {
      setConnected(false)
      setError(
        err instanceof Error ? err.message : 'Unable to load sensor readings.'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client) return

    let active = true

    const initialLoad = async () => {
      try {
        const { data, error: queryError } = await client
          .from('sensor_readings')
          .select(
            'id, device_id, temperature, humidity, soil_moisture, soil_moisture_raw, recorded_at'
          )
          .order('recorded_at', { ascending: false })
          .limit(100)

        if (queryError) throw queryError

        if (active) {
          setReadings(((data ?? []) as SensorReading[]).slice().reverse())
          setConnected(true)
          setError('')
          setLastSyncedAt(new Date().toISOString())
        }
      } catch (err) {
        if (active) {
          setConnected(false)
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load sensor readings.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void initialLoad()

    const channel = client
      .channel('agri-sensor-readings-stream')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sensor_readings',
        },
        () => {
          if (active) void fetchReadings(false)
        }
      )
      .subscribe((status) => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('subscribed')
        } else if (status === 'CHANNEL_ERROR') {
          setRealtimeStatus('error')
        }
      })

    const pollTimer = window.setInterval(() => {
      if (active) void fetchReadings(false)
    }, 10000)

    return () => {
      active = false
      window.clearInterval(pollTimer)
      void client.removeChannel(channel)
    }
  }, [fetchReadings])

  const latest = readings[readings.length - 1] ?? null

  const esp32Online = useMemo(() => {
    if (!connected || !latest) return false
    const ageMs = nowMs - new Date(latest.recorded_at).getTime()
    return Number.isFinite(ageMs) && ageMs <= 150000
  }, [connected, latest, nowMs])

  const environment = useMemo(() => analyzeEnvironment(latest), [latest])
  const alerts = useMemo(
    () => buildAlerts(latest, error, isSupabaseConfigured, lastSyncedAt),
    [latest, error, lastSyncedAt]
  )

  const refresh = useCallback(async () => {
    await fetchReadings(true)
  }, [fetchReadings])

  const value = useMemo<SensorContextValue>(
    () => ({
      readings,
      latest,
      loading,
      refreshing,
      error,
      connected,
      esp32Online,
      realtimeStatus,
      lastSyncedAt,
      environment,
      alerts,
      refresh,
    }),
    [
      readings,
      latest,
      loading,
      refreshing,
      error,
      connected,
      esp32Online,
      realtimeStatus,
      lastSyncedAt,
      environment,
      alerts,
      refresh,
    ]
  )

  return (
    <SensorContext.Provider value={value}>{children}</SensorContext.Provider>
  )
}
