import { useMemo, useState, type ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  Clock,
  Download,
  Droplets,
  RefreshCw,
  Thermometer,
  Waves,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useSensors } from '../lib/sensorContext'

function formatTime(value: string) {
  return new Date(value).toLocaleString([], {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function summarize(values: Array<number | null>) {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v))
  if (!valid.length) return null
  const min = Math.min(...valid)
  const max = Math.max(...valid)
  const avg = Math.round((valid.reduce((sum, v) => sum + v, 0) / valid.length) * 10) / 10
  return { min, max, avg }
}

function SensorCard({
  title,
  value,
  unit,
  tone,
  icon,
  description,
  stats,
}: {
  title: string
  value: number | null
  unit: string
  tone: 'orange' | 'blue' | 'green'
  icon: ReactNode
  description: string
  stats: { min: number; max: number; avg: number } | null
}) {
  return (
    <article className={`metric-card metric-${tone}`}>
      <div className="metric-card-top">
        <div className="metric-icon">{icon}</div>
        <span className="metric-live">
          <i /> {value !== null ? 'LIVE' : 'NO DATA'}
        </span>
      </div>

      <span className="metric-title">{title}</span>

      <div className="metric-reading">
        <strong>{value ?? '--'}</strong>
        <span>{unit}</span>
      </div>

      <div className="metric-description">
        {stats
          ? `Min ${stats.min}${unit} · Avg ${stats.avg}${unit} · Max ${stats.max}${unit}`
          : description}
      </div>
      <div className="metric-bottom-line">
        <span />
      </div>
    </article>
  )
}

type RangeOption = 24 | 50 | 100
type SeriesOption = 'all' | 'temperature' | 'humidity' | 'moisture'

export default function Monitoring() {
  const { readings, latest, loading, refreshing, error, refresh } = useSensors()
  const [range, setRange] = useState<RangeOption>(50)
  const [series, setSeries] = useState<SeriesOption>('all')

  const scopedReadings = useMemo(
    () => readings.slice(-range),
    [readings, range]
  )

  const tempStats = useMemo(
    () => summarize(scopedReadings.map((r) => r.temperature)),
    [scopedReadings]
  )
  const humStats = useMemo(
    () => summarize(scopedReadings.map((r) => r.humidity)),
    [scopedReadings]
  )
  const soilStats = useMemo(
    () => summarize(scopedReadings.map((r) => r.soil_moisture)),
    [scopedReadings]
  )

  const chartData = useMemo(
    () =>
      scopedReadings.map((reading) => ({
        time: new Date(reading.recorded_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        temperature: reading.temperature,
        humidity: reading.humidity,
        moisture: reading.soil_moisture,
      })),
    [scopedReadings]
  )

  const exportCsv = () => {
    if (!scopedReadings.length) return
    const header = 'id,device_id,temperature_c,humidity_pct,soil_moisture_pct,recorded_at'
    const rows = scopedReadings.map((r) =>
      [
        r.id,
        r.device_id ?? '',
        r.temperature ?? '',
        r.humidity ?? '',
        r.soil_moisture ?? '',
        r.recorded_at,
      ].join(',')
    )
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `agri-ai-readings-${scopedReadings.length}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page-enter monitoring-page">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="section-overline">SENSOR NETWORK</span>
            <h2>Live field monitoring</h2>
            <p>
              Real-time DHT11 temperature &amp; humidity and capacitive soil
              moisture telemetry.
            </p>
          </div>

          <div className="monitoring-actions">
            <button
              type="button"
              className="refresh-button"
              onClick={exportCsv}
              disabled={!scopedReadings.length}
            >
              <Download size={15} />
              Export CSV
            </button>

            <button
              type="button"
              className="refresh-button"
              onClick={() => void refresh()}
              disabled={refreshing}
            >
              <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="monitoring-error">
            <AlertTriangle size={17} />
            <span>{error}</span>
          </div>
        )}

        <div className="metrics-grid">
          <SensorCard
            title="Temperature"
            value={latest?.temperature ?? null}
            unit="°C"
            tone="orange"
            icon={<Thermometer size={19} />}
            description="Current air temperature"
            stats={tempStats}
          />

          <SensorCard
            title="Humidity"
            value={latest?.humidity ?? null}
            unit="%"
            tone="blue"
            icon={<Droplets size={19} />}
            description="Relative air humidity"
            stats={humStats}
          />

          <SensorCard
            title="Soil moisture"
            value={latest?.soil_moisture ?? null}
            unit="%"
            tone="green"
            icon={<Waves size={19} />}
            description="Current soil moisture"
            stats={soilStats}
          />
        </div>
      </section>

      <section className="panel monitoring-chart-panel">
        <div className="panel-heading monitoring-chart-head">
          <div>
            <span className="section-overline">HISTORICAL DATA</span>
            <h3>Sensor trends</h3>
          </div>

          <div className="monitoring-controls">
            <div className="pill-tabs" role="group" aria-label="Metric filter">
              {(
                [
                  ['all', 'All'],
                  ['moisture', 'Soil'],
                  ['temperature', 'Temp'],
                  ['humidity', 'Humidity'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={series === key ? 'pill-tab-active' : ''}
                  onClick={() => setSeries(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="pill-tabs" role="group" aria-label="Reading count">
              {([24, 50, 100] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  className={range === count ? 'pill-tab-active' : ''}
                  onClick={() => setRange(count)}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="chart-empty">
            <RefreshCw size={24} className="spin" />
            <strong>Loading sensor data...</strong>
          </div>
        ) : chartData.length === 0 ? (
          <div className="chart-empty">
            <Activity size={25} />
            <strong>No sensor readings available</strong>
            <span>Connect your ESP32 and upload the first reading.</span>
          </div>
        ) : (
          <div className="monitoring-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 12, right: 12, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="monitorMoisture" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a3e635" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#a3e635" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="monitorTemperature" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fb923c" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#fb923c" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="monitorHumidity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#60a5fa" stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#ffffff"
                  strokeOpacity={0.07}
                  vertical={false}
                />

                <XAxis
                  dataKey="time"
                  tick={{ fill: '#81958a', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  tick={{ fill: '#81958a', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip
                  contentStyle={{
                    background: '#10251b',
                    border: '1px solid #294b37',
                    borderRadius: 12,
                    color: '#fff',
                  }}
                />

                {(series === 'all' || series === 'moisture') && (
                  <Area
                    type="monotone"
                    dataKey="moisture"
                    name="Soil moisture (%)"
                    stroke="#a3e635"
                    fill="url(#monitorMoisture)"
                    strokeWidth={2}
                    animationDuration={650}
                    connectNulls
                  />
                )}

                {(series === 'all' || series === 'humidity') && (
                  <Area
                    type="monotone"
                    dataKey="humidity"
                    name="Humidity (%)"
                    stroke="#60a5fa"
                    fill="url(#monitorHumidity)"
                    strokeWidth={2}
                    animationDuration={650}
                    connectNulls
                  />
                )}

                {(series === 'all' || series === 'temperature') && (
                  <Area
                    type="monotone"
                    dataKey="temperature"
                    name="Temperature (°C)"
                    stroke="#fb923c"
                    fill="url(#monitorTemperature)"
                    strokeWidth={2}
                    animationDuration={650}
                    connectNulls
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="chart-legend">
          {(series === 'all' || series === 'moisture') && (
            <>
              <span /> Soil moisture
            </>
          )}
          {(series === 'all' || series === 'humidity') && (
            <>
              <span className="legend-blue" /> Humidity
            </>
          )}
          {(series === 'all' || series === 'temperature') && (
            <>
              <span className="legend-orange" /> Temperature
            </>
          )}
          <small>Last {scopedReadings.length} records</small>
        </div>
      </section>

      <section className="panel monitoring-table-panel">
        <div className="panel-heading">
          <div>
            <span className="section-overline">SENSOR LOG</span>
            <h3>Recent readings</h3>
          </div>
          <span className="activity-count">
            {scopedReadings.length} records
          </span>
        </div>

        {scopedReadings.length > 0 ? (
          <div className="monitoring-table-scroll">
            <table className="monitoring-table">
              <thead>
                <tr>
                  <th>Recorded at</th>
                  <th>Temperature</th>
                  <th>Humidity</th>
                  <th>Soil moisture</th>
                  <th>Device</th>
                </tr>
              </thead>

              <tbody>
                {[...scopedReadings].reverse().map((reading) => (
                  <tr key={reading.id}>
                    <td>
                      <span className="table-time">
                        <Clock size={14} />
                        {formatTime(reading.recorded_at)}
                      </span>
                    </td>
                    <td>{reading.temperature ?? '--'} °C</td>
                    <td>{reading.humidity ?? '--'} %</td>
                    <td>{reading.soil_moisture ?? '--'} %</td>
                    <td>{reading.device_id || 'ESP32'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-activity">
            <Activity size={22} />
            <strong>No readings to display</strong>
            <span>Sensor records will appear here after upload.</span>
          </div>
        )}
      </section>
    </div>
  )
}
