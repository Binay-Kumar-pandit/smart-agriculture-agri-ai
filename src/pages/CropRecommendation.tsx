import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Droplets,
  FlaskConical,
  Leaf,
  Radio,
  Sprout,
  Thermometer,
  Waves,
} from 'lucide-react'
import { useSensors } from '../lib/sensorContext'

interface CropProfile {
  name: string
  water: 'Low' | 'Medium' | 'High'
  minTemp: number
  maxTemp: number
  idealHumidity: string
  soil: string
  season: string
  description: string
}

const crops: CropProfile[] = [
  {
    name: 'Rice',
    water: 'High',
    minTemp: 20,
    maxTemp: 35,
    idealHumidity: '60–85%',
    soil: 'Clay / clay-loam',
    season: 'Kharif',
    description:
      'Thrives in warm, humid climates with high moisture retention and assured water supply.',
  },
  {
    name: 'Wheat',
    water: 'Medium',
    minTemp: 10,
    maxTemp: 25,
    idealHumidity: '40–70%',
    soil: 'Well-drained loamy',
    season: 'Rabi',
    description:
      'Performs best in cool vegetative conditions and mild, dry ripening weather.',
  },
  {
    name: 'Maize',
    water: 'Medium',
    minTemp: 18,
    maxTemp: 32,
    idealHumidity: '50–75%',
    soil: 'Well-drained loamy',
    season: 'Kharif / Rabi',
    description:
      'Versatile cereal crop needing good drainage and steady moisture during tasseling.',
  },
  {
    name: 'Pearl Millet (Bajra)',
    water: 'Low',
    minTemp: 25,
    maxTemp: 38,
    idealHumidity: '25–60%',
    soil: 'Sandy / light loamy',
    season: 'Kharif',
    description:
      'Drought-tolerant crop well suited to warmer temperatures and lower soil moisture.',
  },
  {
    name: 'Chickpea (Chana)',
    water: 'Low',
    minTemp: 15,
    maxTemp: 30,
    idealHumidity: '30–60%',
    soil: 'Well-drained loamy',
    season: 'Rabi',
    description:
      'Cool-season pulse crop that fixes atmospheric nitrogen and avoids waterlogged soils.',
  },
  {
    name: 'Mustard',
    water: 'Low',
    minTemp: 10,
    maxTemp: 25,
    idealHumidity: '35–65%',
    soil: 'Sandy loam / loamy',
    season: 'Rabi',
    description:
      'Oilseed crop suited to cool winters with moderate to low irrigation demand.',
  },
  {
    name: 'Soybean',
    water: 'Medium',
    minTemp: 20,
    maxTemp: 32,
    idealHumidity: '55–80%',
    soil: 'Fertile loamy',
    season: 'Kharif',
    description:
      'Warm-season legume sensitive to prolonged waterlogging; benefits from balanced moisture.',
  },
  {
    name: 'Tomato',
    water: 'Medium',
    minTemp: 18,
    maxTemp: 30,
    idealHumidity: '50–70%',
    soil: 'Loamy / sandy loam',
    season: 'Kharif / Rabi / Zaid',
    description:
      'High-value vegetable crop needing consistent drip moisture without excessive humidity.',
  },
  {
    name: 'Potato',
    water: 'Medium',
    minTemp: 12,
    maxTemp: 24,
    idealHumidity: '55–80%',
    soil: 'Loose sandy loam',
    season: 'Rabi',
    description:
      'Cool-weather tuber crop requiring loose, aerated soil and regular light irrigation.',
  },
  {
    name: 'Cotton',
    water: 'Medium',
    minTemp: 21,
    maxTemp: 37,
    idealHumidity: '40–70%',
    soil: 'Deep black / loamy',
    season: 'Kharif',
    description:
      'Warm-weather fiber crop needing bright sun, moderate water, and good drainage.',
  },
  {
    name: 'Groundnut',
    water: 'Low',
    minTemp: 22,
    maxTemp: 34,
    idealHumidity: '45–75%',
    soil: 'Sandy loam',
    season: 'Kharif / Zaid',
    description:
      'Prefers light, friable soil so pegs can penetrate easily without standing water.',
  },
  {
    name: 'Sugarcane',
    water: 'High',
    minTemp: 22,
    maxTemp: 38,
    idealHumidity: '55–85%',
    soil: 'Deep loamy / clay-loam',
    season: 'Kharif / Perennial',
    description:
      'Long-duration tropical crop requiring abundant moisture and warm temperatures.',
  },
]

function moistureToWaterLevel(soilMoisture: number | null): 'all' | 'low' | 'medium' | 'high' {
  if (soilMoisture === null) return 'all'
  if (soilMoisture < 35) return 'low'
  if (soilMoisture <= 65) return 'medium'
  return 'high'
}

export default function CropRecommendation() {
  const { latest } = useSensors()

  const [temperature, setTemperature] = useState('25')
  const [water, setWater] = useState('all')
  const [season, setSeason] = useState('all')
  const [soilType, setSoilType] = useState('all')
  const [usingLiveSensors, setUsingLiveSensors] = useState(false)

  const applyLiveSensors = () => {
    if (!latest) return
    if (latest.temperature !== null) {
      setTemperature(String(Math.round(latest.temperature)))
    }
    if (latest.soil_moisture !== null) {
      setWater(moistureToWaterLevel(latest.soil_moisture))
    }
    setUsingLiveSensors(true)
  }

  const scoredCrops = useMemo(() => {
    const temp = Number(temperature)
    const hasTemp = temperature.trim() !== '' && Number.isFinite(temp)

    return crops
      .filter((crop) => {
        const tempMatch = !hasTemp || (temp >= crop.minTemp && temp <= crop.maxTemp)
        const waterMatch = water === 'all' || crop.water.toLowerCase() === water
        const seasonMatch =
          season === 'all' || crop.season.toLowerCase().includes(season)
        const soilMatch =
          soilType === 'all' || crop.soil.toLowerCase().includes(soilType)
        return tempMatch && waterMatch && seasonMatch && soilMatch
      })
      .map((crop) => {
        const midpoint = (crop.minTemp + crop.maxTemp) / 2
        const distance = hasTemp ? Math.abs(temp - midpoint) : 5
        const fit = distance <= 4 ? 'Strong fit' : 'Suitable'
        return { ...crop, fit }
      })
  }, [temperature, water, season, soilType])

  return (
    <div className="page-enter">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="section-overline">SMART CROP PLANNING</span>
            <h2>Crop advisor</h2>
            <p>
              Match crops to your field temperature, water availability, soil
              texture, and season.
            </p>
          </div>

          <button
            type="button"
            className="refresh-button"
            onClick={applyLiveSensors}
            disabled={!latest}
            title={
              latest
                ? 'Fill inputs from latest ESP32 reading'
                : 'Waiting for ESP32 sensor readings'
            }
          >
            <Radio size={15} />
            {latest
              ? `Use live sensors (${latest.temperature ?? '--'}°C · ${latest.soil_moisture ?? '--'}%)`
              : 'No live sensors yet'}
          </button>
        </div>

        <div className="panel crop-form-panel">
          <div className="crop-form-header">
            <div>
              <h3>Your field conditions</h3>
              <p>
                {usingLiveSensors && latest
                  ? `Pre-filled from ESP32 reading at ${new Date(latest.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Adjust freely to explore options.`
                  : 'Enter field conditions or sync directly from your latest ESP32 sensor reading.'}
              </p>
            </div>
            {latest?.humidity !== null && latest?.humidity !== undefined && (
              <span className="chart-period">
                LIVE HUMIDITY: {latest.humidity}%
              </span>
            )}
          </div>

          <div className="crop-input-grid">
            <label>
              <span>
                <Thermometer size={16} /> Temperature (°C)
              </span>
              <input
                type="number"
                min="-10"
                max="60"
                value={temperature}
                onChange={(event) => {
                  setTemperature(event.target.value)
                  setUsingLiveSensors(false)
                }}
              />
            </label>

            <label>
              <span>
                <Droplets size={16} /> Water / moisture level
              </span>
              <select
                value={water}
                onChange={(event) => {
                  setWater(event.target.value)
                  setUsingLiveSensors(false)
                }}
              >
                <option value="all">Any availability</option>
                <option value="low">Low (&lt; 35% soil moisture)</option>
                <option value="medium">Medium (35–65% soil moisture)</option>
                <option value="high">High (&gt; 65% soil moisture)</option>
              </select>
            </label>

            <label>
              <span>
                <Leaf size={16} /> Growing season
              </span>
              <select
                value={season}
                onChange={(event) => setSeason(event.target.value)}
              >
                <option value="all">Any season</option>
                <option value="kharif">Kharif (Monsoon)</option>
                <option value="rabi">Rabi (Winter)</option>
                <option value="zaid">Zaid (Summer)</option>
              </select>
            </label>

            <label>
              <span>
                <FlaskConical size={16} /> Soil texture
              </span>
              <select
                value={soilType}
                onChange={(event) => setSoilType(event.target.value)}
              >
                <option value="all">Any soil</option>
                <option value="loam">Loamy</option>
                <option value="clay">Clay</option>
                <option value="sandy">Sandy</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="section-overline">SUGGESTED OPTIONS</span>
            <h2>Suitable crops</h2>
            <p>{scoredCrops.length} matching crops based on your criteria.</p>
          </div>
        </div>

        <div className="crop-results-grid">
          {scoredCrops.length ? (
            scoredCrops.map((crop) => (
              <article className="panel crop-result-card" key={crop.name}>
                <div className="crop-card-top">
                  <div className="crop-card-icon">
                    <Sprout size={23} />
                  </div>
                  <span className="crop-fit-badge">{crop.fit}</span>
                </div>

                <span className="crop-season">{crop.season}</span>
                <h3>{crop.name}</h3>
                <p>{crop.description}</p>

                <div className="crop-facts">
                  <span>
                    <Droplets size={15} /> Water: {crop.water}
                  </span>
                  <span>
                    <Thermometer size={15} /> {crop.minTemp}–{crop.maxTemp}°C
                  </span>
                  <span>
                    <Waves size={15} /> RH: {crop.idealHumidity}
                  </span>
                  <span>
                    <FlaskConical size={15} /> {crop.soil}
                  </span>
                </div>
              </article>
            ))
          ) : (
            <div className="panel chart-empty">
              <Sprout size={26} />
              <strong>No matching crops found</strong>
              <span>
                Try setting Water availability or Soil texture to &quot;Any&quot;
                or adjusting temperature.
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="assistant-disclaimer">
        <ArrowRight size={15} />
        <p>
          <strong>Agronomic Note:</strong> These crop suggestions match
          temperature, moisture, and soil ranges—not regional rainfall
          forecasts or market conditions. Validate with local agricultural
          extension guidance and soil lab tests.
        </p>
      </div>
    </div>
  )
}
