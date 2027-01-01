import { useMemo, type ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Cloud,
  CloudFog,
  Droplets,
  RefreshCw,
  Sprout,
  Sun,
  Thermometer,
  Waves,
  Wind,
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
import { useNavigate } from 'react-router-dom'
import { isSupabaseConfigured } from '../lib/supabase'
import { useSensors } from '../lib/sensorContext'

function MetricCard({
  title,
  value,
  unit,
  icon,
  tone,
  description,
}: {
  title: string
  value: number | null
  unit: string
  icon: ReactNode
  tone: string
  description: string
}) {
  const hasValue = value !== null

  return (
    <article className={`metric-card metric-${tone}`}>
      <div className="metric-card-top">
        <div className="metric-icon">{icon}</div>
        <span className="metric-live">
          <i /> {hasValue ? 'LATEST' : 'NO DATA'}
        </span>
      </div>

      <span className="metric-title">{title}</span>

      <div className="metric-reading">
        <strong>{hasValue ? value : '--'}</strong>
        <span>{unit}</span>
      </div>

      <div className="metric-description">{description}</div>
      <div className="metric-bottom-line">
        <span />
      </div>
    </article>
  )
}

export default function Home() {
  const navigate = useNavigate()
  const {
    readings,
    latest,
    loading,
    refreshing,
    error,
    environment,
    refresh,
  } = useSensors()

  const recent24 = useMemo(() => readings.slice(-24), [readings])

  const chartData = useMemo(
    () =>
      recent24.map((item) => ({
        time: new Date(item.recorded_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        moisture: item.soil_moisture,
      })),
    [recent24]
  )

  return (
    <div className="page-enter">
      {/* Dynamic sensor-driven environment hero */}
      <section className={`environment-hero scene-${environment.type}`}>
        <div className="scene-atmosphere">
          {environment.type === 'hot' && (
            <>
              <div className="sun-rays">
                <Sun size={105} />
              </div>
              <div className="heat-wave wave-one" />
              <div className="heat-wave wave-two" />
            </>
          )}

          {environment.type === 'fog' && (
            <>
              <div className="fog-layer fog-one" />
              <div className="fog-layer fog-two" />
              <CloudFog className="scene-cloud" size={65} />
            </>
          )}

          {(environment.type === 'dry' || environment.type === 'thirsty') && (
            <>
              <Sun className="dry-sun" size={85} />
              <div className="heat-wave wave-one" />
              <div className="heat-wave wave-two" />
              <div className="dry-ground" />
              <div className="dry-crack" />
              <div className="dry-crack crack-two" />
            </>
          )}

          {environment.type === 'cool' && (
            <>
              <Cloud className="cool-cloud cloud-one" size={80} />
              <Wind className="cool-cloud cloud-two" size={58} />
            </>
          )}

          {(environment.type === 'fresh' || environment.type === 'waiting') && (
            <>
              <div className="fresh-sun">
                <Sun size={78} />
              </div>
              <div className="floating-leaf leaf-a">✳</div>
              <div className="floating-leaf leaf-b">✦</div>
            </>
          )}

          <div className="scene-hill hill-back" />
          <div className="scene-hill hill-front" />

          <div className="scene-crops">
            <span>🌱</span>
            <span>🌿</span>
            <span>🌱</span>
            <span>🌿</span>
            <span>🌱</span>
          </div>
        </div>

        <div className="environment-content">
          <div className="hero-kicker">
            <span>✳</span> LIVE LOCAL SENSOR ENVIRONMENT
          </div>

          <h2>{environment.title}</h2>

          <div className="environment-subtitle">
            <span className="environment-indicator" />
            {environment.subtitle}
          </div>

          <p>{environment.advice}</p>

          <div className="hero-buttons">
            <button
              type="button"
              className="primary-button"
              onClick={() => navigate('/monitoring')}
            >
              View field data <ArrowRight size={17} />
            </button>

            <button
              type="button"
              className="text-button"
              onClick={() => navigate('/assistant')}
            >
              Ask AI assistant <ArrowUpRight size={16} />
            </button>
          </div>
        </div>

        <div className="environment-readings">
          <span className="readings-label">LOCAL SENSOR SNAPSHOT</span>

          <div>
            <Thermometer size={16} />
            <strong>
              {latest?.temperature !== null && latest?.temperature !== undefined
                ? `${latest.temperature}°`
                : '--'}
            </strong>
            <small>Temp</small>
          </div>

          <div>
            <Droplets size={16} />
            <strong>
              {latest?.humidity !== null && latest?.humidity !== undefined
                ? `${latest.humidity}%`
                : '--'}
            </strong>
            <small>Humidity</small>
          </div>

          <div>
            <Waves size={16} />
            <strong>
              {latest?.soil_moisture !== null &&
              latest?.soil_moisture !== undefined
                ? `${latest.soil_moisture}%`
                : '--'}
            </strong>
            <small>Soil</small>
          </div>
        </div>
      </section>

      {/* Sensor metrics */}
      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="section-overline">REAL-TIME OVERVIEW</span>
            <h2>Farm conditions</h2>
            <p>
              Measured by your ESP32 DHT11 &amp; capacitive soil moisture
              sensors (local readings, not an external weather forecast).
            </p>
          </div>

          <button
            type="button"
            className="refresh-button"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            Refresh data
          </button>
        </div>

        <div className="metrics-grid">
          <MetricCard
            title="Air temperature"
            value={latest?.temperature ?? null}
            unit="°C"
            icon={<Thermometer size={19} />}
            tone="orange"
            description="DHT11 ambient air temperature"
          />

          <MetricCard
            title="Air humidity"
            value={latest?.humidity ?? null}
            unit="%"
            icon={<Droplets size={19} />}
            tone="blue"
            description="DHT11 relative humidity"
          />

          <MetricCard
            title="Soil moisture"
            value={latest?.soil_moisture ?? null}
            unit="%"
            icon={<Waves size={19} />}
            tone="green"
            description="Capacitive root-zone moisture"
          />
        </div>
      </section>

      {/* Analytics */}
      <section className="dashboard-grid">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <span className="section-overline">FIELD ANALYTICS</span>
              <h3>Moisture trends</h3>
            </div>

            <span className="chart-period">
              LAST {recent24.length || 24} READINGS
            </span>
          </div>

          {chartData.some((item) => item.moisture !== null) ? (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 15, right: 8, left: -22, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="moistureGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#a3e635" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#a3e635" stopOpacity={0} />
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
                    domain={[0, 100]}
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

                  <Area
                    type="monotone"
                    dataKey="moisture"
                    name="Soil moisture (%)"
                    stroke="#a3e635"
                    strokeWidth={2.5}
                    fill="url(#moistureGradient)"
                    isAnimationActive
                    animationDuration={700}
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="chart-empty">
              {loading ? (
                <>
                  <RefreshCw size={25} className="spin" />
                  <strong>Loading sensor readings...</strong>
                </>
              ) : error ? (
                <>
                  <AlertTriangle size={25} />
                  <strong>Could not load sensor data</strong>
                  <span>{error}</span>
                </>
              ) : !isSupabaseConfigured ? (
                <>
                  <Activity size={25} />
                  <strong>Connect your Supabase project</strong>
                  <span>Check your .env.local settings.</span>
                </>
              ) : (
                <>
                  <Waves size={25} />
                  <strong>Waiting for your first sensor reading</strong>
                  <span>Your ESP32 readings will appear here.</span>
                </>
              )}
            </div>
          )}

          <div className="chart-legend">
            <span /> Soil moisture
            <small>Percentage</small>
          </div>
        </div>

        <div className="panel insight-panel">
          <div className="insight-orb">
            <Bot size={22} />
          </div>
          <span className="section-overline">INTELLIGENCE, AT A GLANCE</span>
          <h3>
            Understand your
            <br />
            <em>farm with AI.</em>
          </h3>
          <p>
            Ask about irrigation timing, crop selection, or trends in your live
            and historical ESP32 sensor readings.
          </p>
          <button
            type="button"
            className="insight-button"
            onClick={() => navigate('/assistant')}
          >
            Explore AI assistant <ArrowRight size={16} />
          </button>
          <div className="insight-decoration">✳</div>
        </div>
      </section>

      {/* Recent activity */}
      <section className="bottom-grid">
        <div className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <span className="section-overline">LATEST UPDATES</span>
              <h3>Recent sensor activity</h3>
            </div>
            <span className="activity-count">{recent24.length} records</span>
          </div>

          {recent24.length ? (
            <div className="activity-list">
              {[...recent24]
                .reverse()
                .slice(0, 4)
                .map((reading) => (
                  <div className="activity-item" key={reading.id}>
                    <div className="activity-icon">
                      <Activity size={17} />
                    </div>

                    <div className="activity-text">
                      <strong>Sensor reading received</strong>
                      <span>
                        {reading.temperature ?? '--'}°C temperature ·{' '}
                        {reading.humidity ?? '--'}% humidity ·{' '}
                        {reading.soil_moisture ?? '--'}% moisture
                      </span>
                    </div>

                    <time>
                      {new Date(reading.recorded_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  </div>
                ))}
            </div>
          ) : (
            <div className="empty-activity">
              <Activity size={22} />
              <strong>No sensor activity yet</strong>
              <span>
                When your ESP32 uploads readings, updates will appear here.
              </span>
            </div>
          )}
        </div>

        <div className="weather-card">
          <div className="weather-top">
            <span>LOCAL SENSOR STATUS</span>
            <Sprout size={21} />
          </div>

          <h3>{environment.title}</h3>
          <p>{environment.advice}</p>

          <div className="weather-bottom">
            <span>
              <span className="status-pulse" /> {environment.badge}
            </span>
            <strong>
              {readings.length ? 'DATA RECEIVED' : 'AWAITING DATA'}
            </strong>
          </div>
        </div>
      </section>
    </div>
  )
}
