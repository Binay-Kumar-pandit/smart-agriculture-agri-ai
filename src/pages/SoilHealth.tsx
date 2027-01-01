import { useMemo, useState } from 'react'
import {
  Activity,
  Droplets,
  FlaskConical,
  Info,
  Leaf,
  RefreshCw,
  Thermometer,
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

export default function SoilHealth() {
  const { readings, latest, loading, refreshing, refresh } = useSensors()

  // Manual lab / test-kit inputs (hardware currently provides soil moisture & air temp/humidity)
  const [ph, setPh] = useState('6.5')
  const [organicMatter, setOrganicMatter] = useState('2.5')
  const [nitrogen, setNitrogen] = useState('')
  const [phosphorus, setPhosphorus] = useState('')
  const [potassium, setPotassium] = useState('')

  const phValue = Number(ph)
  const organicValue = Number(organicMatter)

  const phStatus =
    !Number.isFinite(phValue) || ph.trim() === ''
      ? 'Enter a valid pH'
      : phValue < 5.5
        ? 'Acidic — lime may be needed'
        : phValue > 7.5
          ? 'Alkaline — micronutrients may lock'
          : 'Optimal near-neutral (5.5–7.5)'

  const organicStatus =
    !Number.isFinite(organicValue) || organicMatter.trim() === ''
      ? 'Enter a valid value'
      : organicValue < 1.5
        ? 'Low — add compost or cover crops'
        : organicValue < 3
          ? 'Moderate — maintain organic inputs'
          : 'Rich — strong moisture retention'

  const moistureValue = latest?.soil_moisture ?? null
  const moistureStatus =
    moistureValue === null
      ? 'Waiting for ESP32 soil sensor'
      : moistureValue < 30
        ? 'Dry — irrigation recommended soon'
        : moistureValue > 75
          ? 'Saturated — pause irrigation'
          : 'Balanced root-zone moisture'

  const soilChartData = useMemo(
    () =>
      readings.slice(-30).map((item) => ({
        time: new Date(item.recorded_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        moisture: item.soil_moisture,
        temperature: item.temperature,
      })),
    [readings]
  )

  const npkSummary = useMemo(() => {
    const n = Number(nitrogen)
    const p = Number(phosphorus)
    const k = Number(potassium)
    const hasAny =
      nitrogen.trim() !== '' ||
      phosphorus.trim() !== '' ||
      potassium.trim() !== ''

    if (!hasAny) {
      return 'Optional manual NPK fields are empty. Enter soil test lab values (kg/ha) when available for nutrient guidance.'
    }

    const notes: string[] = []
    if (nitrogen.trim() !== '' && Number.isFinite(n)) {
      notes.push(
        n < 240
          ? `Nitrogen (${n} kg/ha) is low — supports leaf growth; consider split urea or organic compost.`
          : n > 480
            ? `Nitrogen (${n} kg/ha) is high — avoid excess nitrogen to prevent lodging.`
            : `Nitrogen (${n} kg/ha) is in a moderate range.`
      )
    }
    if (phosphorus.trim() !== '' && Number.isFinite(p)) {
      notes.push(
        p < 11
          ? `Phosphorus (${p} kg/ha) is low — important for root establishment.`
          : p > 25
            ? `Phosphorus (${p} kg/ha) is high — avoid unnecessary phosphate application.`
            : `Phosphorus (${p} kg/ha) is adequate.`
      )
    }
    if (potassium.trim() !== '' && Number.isFinite(k)) {
      notes.push(
        k < 110
          ? `Potassium (${k} kg/ha) is low — aids drought tolerance and fruit quality.`
          : k > 280
            ? `Potassium (${k} kg/ha) is high.`
            : `Potassium (${k} kg/ha) is balanced.`
      )
    }
    return notes.join(' ')
  }, [nitrogen, phosphorus, potassium])

  return (
    <div className="page-enter">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="section-overline">UNDERGROUND INTELLIGENCE</span>
            <h2>Soil health</h2>
            <p>
              Combines live ESP32 soil moisture &amp; temperature telemetry with
              manual soil-test pH, organic matter, and NPK tracking.
            </p>
          </div>

          <button
            type="button"
            className="refresh-button"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            Sync sensor
          </button>
        </div>

        <div className="metrics-grid soil-metrics-grid">
          <article className="metric-card metric-green">
            <div className="metric-card-top">
              <div className="metric-icon">
                <Droplets size={19} />
              </div>
              <span className="metric-live">
                <i /> {moistureValue !== null ? 'LIVE SENSOR' : 'NO DATA'}
              </span>
            </div>
            <span className="metric-title">Soil moisture</span>
            <div className="metric-reading">
              <strong>{moistureValue ?? '--'}</strong>
              <span>%</span>
            </div>
            <div className="metric-description">{moistureStatus}</div>
            <div className="metric-bottom-line">
              <span />
            </div>
          </article>

          <article className="metric-card metric-orange">
            <div className="metric-card-top">
              <div className="metric-icon">
                <Thermometer size={19} />
              </div>
              <span className="metric-live">
                <i /> {latest?.temperature !== null && latest?.temperature !== undefined ? 'LIVE SENSOR' : 'NO DATA'}
              </span>
            </div>
            <span className="metric-title">Ambient temperature</span>
            <div className="metric-reading">
              <strong>{latest?.temperature ?? '--'}</strong>
              <span>°C</span>
            </div>
            <div className="metric-description">
              Affects soil evaporation &amp; microbial activity
            </div>
            <div className="metric-bottom-line">
              <span />
            </div>
          </article>

          <article className="metric-card metric-blue">
            <div className="metric-card-top">
              <div className="metric-icon">
                <FlaskConical size={19} />
              </div>
              <span className="metric-live">
                <i /> MANUAL TEST
              </span>
            </div>
            <span className="metric-title">Soil pH</span>
            <div className="metric-reading">
              <strong>{ph || '--'}</strong>
            </div>
            <div className="metric-description">{phStatus}</div>
            <div className="metric-bottom-line">
              <span />
            </div>
          </article>

          <article className="metric-card metric-green">
            <div className="metric-card-top">
              <div className="metric-icon">
                <Leaf size={19} />
              </div>
              <span className="metric-live">
                <i /> MANUAL TEST
              </span>
            </div>
            <span className="metric-title">Organic matter</span>
            <div className="metric-reading">
              <strong>{organicMatter || '--'}</strong>
              <span>%</span>
            </div>
            <div className="metric-description">{organicStatus}</div>
            <div className="metric-bottom-line">
              <span />
            </div>
          </article>
        </div>
      </section>

      {/* Live Soil Moisture Trend */}
      <section className="panel soil-chart-panel">
        <div className="panel-heading">
          <div>
            <span className="section-overline">MOISTURE &amp; TEMPERATURE TREND</span>
            <h3>Recent soil moisture stability</h3>
          </div>
          <span className="chart-period">
            LAST {soilChartData.length} READINGS
          </span>
        </div>

        {loading ? (
          <div className="chart-empty">
            <RefreshCw size={24} className="spin" />
            <strong>Loading sensor history...</strong>
          </div>
        ) : soilChartData.length === 0 ? (
          <div className="chart-empty">
            <Droplets size={24} />
            <strong>Waiting for ESP32 soil moisture readings</strong>
            <span>Historical soil trends will chart here automatically.</span>
          </div>
        ) : (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={soilChartData}
                margin={{ top: 15, right: 8, left: -22, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="soilHealthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a3e635" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#a3e635" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#ffffff" strokeOpacity={0.07} vertical={false} />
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
                  strokeWidth={2.4}
                  fill="url(#soilHealthGrad)"
                  connectNulls
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Manual Lab / Future Sensor Inputs */}
      <section className="panel soil-input-panel">
        <div className="panel-heading">
          <div>
            <span className="section-overline">SOIL TEST &amp; NPK EXPLORER</span>
            <h3>Enter manual soil test &amp; NPK values</h3>
          </div>
          <Activity size={20} />
        </div>

        <div className="crop-input-grid">
          <label>
            <span>
              <FlaskConical size={16} /> Soil pH (0–14)
            </span>
            <input
              type="number"
              min="0"
              max="14"
              step="0.1"
              value={ph}
              onChange={(event) => setPh(event.target.value)}
            />
          </label>

          <label>
            <span>
              <Leaf size={16} /> Organic matter (%)
            </span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={organicMatter}
              onChange={(event) => setOrganicMatter(event.target.value)}
            />
          </label>

          <label>
            <span>Nitrogen (N, kg/ha)</span>
            <input
              type="number"
              min="0"
              placeholder="Optional lab value"
              value={nitrogen}
              onChange={(event) => setNitrogen(event.target.value)}
            />
          </label>

          <label>
            <span>Phosphorus (P, kg/ha)</span>
            <input
              type="number"
              min="0"
              placeholder="Optional lab value"
              value={phosphorus}
              onChange={(event) => setPhosphorus(event.target.value)}
            />
          </label>

          <label>
            <span>Potassium (K, kg/ha)</span>
            <input
              type="number"
              min="0"
              placeholder="Optional lab value"
              value={potassium}
              onChange={(event) => setPotassium(event.target.value)}
            />
          </label>
        </div>

        <div className="npk-analysis-box">
          <strong>NPK &amp; Nutrient Assessment</strong>
          <p>{npkSummary}</p>
        </div>
      </section>

      <section className="soil-info-grid">
        <article className="panel soil-info-card">
          <div className="crop-card-icon">
            <FlaskConical size={21} />
          </div>
          <h3>Understanding pH</h3>
          <p>
            Soil pH controls nutrient solubility. Most crops thrive between 6.0
            and 7.5; extreme acidity or alkalinity restricts phosphorus and
            micronutrient uptake.
          </p>
        </article>

        <article className="panel soil-info-card">
          <div className="crop-card-icon">
            <Leaf size={21} />
          </div>
          <h3>Organic matter</h3>
          <p>
            Compost, green manures, and crop residues build soil aggregation,
            buffer temperature swings, and increase water-holding capacity.
          </p>
        </article>

        <article className="panel soil-info-card">
          <div className="crop-card-icon">
            <Droplets size={21} />
          </div>
          <h3>Moisture management</h3>
          <p>
            Pair your ESP32 capacitive sensor trend with physical root-zone
            checks to avoid both drought stress and anaerobic waterlogging.
          </p>
        </article>
      </section>

      <div className="assistant-disclaimer">
        <Info size={16} />
        <p>
          <strong>Important:</strong> Soil moisture and temperature are live
          ESP32 readings; pH, organic matter, and NPK are manual inputs until
          dedicated pH/NPK sensors are connected. Confirm fertilizer doses with
          a certified laboratory soil test.
        </p>
      </div>
    </div>
  )
}
