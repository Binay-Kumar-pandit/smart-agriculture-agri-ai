import { useMemo, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Bug,
  Cpu,
  Droplets,
  FlaskConical,
  Leaf,
  Search,
  Sprout,
  Sun,
} from 'lucide-react'

interface Article {
  category: string
  title: string
  description: string
  icon: ReactNode
  read: string
  content: string[]
  takeaways: string[]
}

const articles: Article[] = [
  {
    category: 'Smart Farming',
    title: 'Calibrating ESP32 & capacitive soil sensors',
    description:
      'Get reliable moisture percentages from your capacitive soil sensor and DHT11 node.',
    icon: <Cpu size={21} />,
    read: '5 min read',
    content: [
      'Capacitive soil moisture sensors output an analog voltage that decreases as water content rises. Because soil texture and ESP32 ADC characteristics vary, raw analog values should be calibrated in dry air and clean water—or directly in air-dried vs. field-capacity soil.',
      'Mount the DHT11 sensor inside a shaded, ventilated radiation shield roughly at canopy height. Direct sunlight on the housing will skew temperature upward and humidity downward.',
    ],
    takeaways: [
      'Record raw dry and wet ADC baselines before mapping to 0–100%.',
      'Insert the capacitive probe at active root depth (5–10 cm for seedlings).',
      'Upload readings every 60 seconds and review multi-hour trends rather than single spikes.',
    ],
  },
  {
    category: 'Irrigation',
    title: 'Irrigation scheduling with soil moisture trends',
    description:
      'Use root-zone moisture thresholds and timing to save water and prevent root rot.',
    icon: <Droplets size={21} />,
    read: '5 min read',
    content: [
      'Effective irrigation maintains soil moisture between the refill point and field capacity. Watering too early wastes water and leaches nitrogen; watering too late stresses plants during flowering and grain filling.',
      'When your soil sensor drops below 30% during hot afternoons, confirm moisture by hand a few centimeters below the surface and irrigate early morning or late evening to cut evaporation loss.',
    ],
    takeaways: [
      'Irrigate in early morning or evening when wind and heat are lower.',
      'Avoid keeping soil continuously above 80%, which starves roots of oxygen.',
      'Drip irrigation delivers water directly to roots with minimal leaf wetness.',
    ],
  },
  {
    category: 'Fertilizers',
    title: 'Balanced NPK & nutrient timing',
    description:
      'Understand Nitrogen, Phosphorus, and Potassium roles and how to avoid over-application.',
    icon: <FlaskConical size={21} />,
    read: '6 min read',
    content: [
      'Nitrogen (N) drives leafy vegetative growth, Phosphorus (P) supports early root development and energy transfer, and Potassium (K) regulates water balance, stalk strength, and stress tolerance.',
      'Applying all nitrogen at planting often causes leaching before crops can use it. Splitting nitrogen doses across vegetative stages and pairing synthetic fertilizers with compost improves nutrient-use efficiency.',
    ],
    takeaways: [
      'Base fertilizer quantities on a certified soil test rather than guesswork.',
      'Split nitrogen applications to match active crop uptake stages.',
      'Maintain near-neutral soil pH (6.0–7.5) so applied nutrients remain available.',
    ],
  },
  {
    category: 'Crop Diseases',
    title: 'Preventing humidity-driven fungal diseases',
    description:
      'Recognize early blight, powdery mildew, and damping-off risks when humidity stays high.',
    icon: <Bug size={21} />,
    read: '5 min read',
    content: [
      'Prolonged relative humidity above 80% combined with warm nights allows fungal spores to germinate on wet leaves. Diseases such as powdery mildew, downy mildew, and early blight spread quickly in dense canopies.',
      'Use your humidity alerts as an early scouting trigger: inspect lower leaves for spots, yellowing, or white powder, improve plant spacing for airflow, and avoid overhead sprinkling late in the evening.',
    ],
    takeaways: [
      'Scout lower leaves whenever local humidity stays >= 80% for several hours.',
      'Remove heavily infected leaves early and sanitize pruning tools.',
      'Rotate non-host crops each season to break soil-borne pathogen cycles.',
    ],
  },
  {
    category: 'Soil Health',
    title: 'Building organic matter and resilient soil',
    description:
      'Practical approaches to mulching, cover cropping, and maintaining soil pH.',
    icon: <Leaf size={21} />,
    read: '6 min read',
    content: [
      'Organic matter acts like a sponge inside soil—holding both water and exchangeable nutrients while feeding beneficial microbes and earthworms.',
      'Surface mulching with straw or dried leaves lowers daytime soil temperature, slows evaporation, and suppresses weeds, which directly stabilizes your soil moisture readings.',
    ],
    takeaways: [
      'Apply 3–5 cm of organic mulch around rows in hot, dry weather.',
      'Include legumes (chickpea, soybean, mung) in rotations to add natural nitrogen.',
      'Minimize unnecessary deep tillage that accelerates organic carbon loss.',
    ],
  },
  {
    category: 'Crop Management',
    title: 'Matching crops to Kharif, Rabi & Zaid seasons',
    description:
      'Choose varieties suited to your temperature band, water supply, and soil texture.',
    icon: <Sprout size={21} />,
    read: '5 min read',
    content: [
      'Seasonal crop planning aligns each growth stage with favorable temperature and moisture. Kharif crops (rice, maize, millet, soybean) handle warm monsoon conditions, while Rabi crops (wheat, chickpea, mustard, potato) thrive in cooler winters.',
      'Remember that local ESP32 sensors measure current field microclimate, not seasonal rainfall forecasts—always combine sensor trends with local agricultural advisories.',
    ],
    takeaways: [
      'Match crop water demand (Low/Medium/High) to reliable irrigation availability.',
      'Check soil drainage before planting pulses or tubers in heavy clay.',
      'Use the Crop Advisor page to filter crops against live sensor conditions.',
    ],
  },
  {
    category: 'Environment',
    title: 'Managing heat stress in high temperatures',
    description:
      'Protect flowering and fruiting crops when ambient temperatures cross 35°C.',
    icon: <Sun size={21} />,
    read: '4 min read',
    content: [
      'When air temperatures exceed 35°C, plant transpiration accelerates rapidly. If soil moisture is simultaneously low, stomata close to conserve water, slowing photosynthesis and causing flower drop.',
      'Frequent light irrigation, organic mulching, and windbreaks help moderate canopy heat stress during hot spells.',
    ],
    takeaways: [
      'Watch soil moisture closely whenever air temperature rises >= 35°C.',
      'Avoid foliar sprays during peak midday sun to prevent leaf scorch.',
      'Mulch bare soil to lower root-zone heat.',
    ],
  },
]

const categories = [
  'All',
  ...new Set(articles.map((article) => article.category)),
]

export default function Knowledge() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [selected, setSelected] = useState<Article | null>(null)

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return articles.filter((article) => {
      const matchesCategory =
        category === 'All' || article.category === category
      const matchesSearch =
        !query ||
        article.title.toLowerCase().includes(query) ||
        article.description.toLowerCase().includes(query) ||
        article.category.toLowerCase().includes(query) ||
        article.content.some((p) => p.toLowerCase().includes(query))

      return matchesCategory && matchesSearch
    })
  }, [search, category])

  return (
    <div className="page-enter">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="section-overline">LEARN · EXPLORE · GROW</span>
            <h2>Knowledge hub</h2>
            <p>
              Guides on irrigation, fertilizers, crop diseases, soil health, and
              ESP32 sensor farming.
            </p>
          </div>
          <div className="metric-icon metric-lime-icon">
            <BookOpen size={22} />
          </div>
        </div>

        <div className="knowledge-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setSelected(null)
            }}
            placeholder="Search irrigation, NPK, diseases, ESP32..."
            aria-label="Search knowledge articles"
          />
        </div>

        <div className="knowledge-categories">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              className={category === item ? 'category-active' : ''}
              onClick={() => {
                setCategory(item)
                setSelected(null)
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {selected ? (
        <article className="panel knowledge-detail">
          <button
            type="button"
            className="text-button"
            onClick={() => setSelected(null)}
          >
            ← Back to articles
          </button>

          <div className="knowledge-detail-head">
            <div className="crop-card-icon">{selected.icon}</div>
            <div>
              <span className="section-overline">{selected.category}</span>
              <span className="knowledge-read-time"> · {selected.read}</span>
            </div>
          </div>

          <h2>{selected.title}</h2>

          <div className="knowledge-detail-body">
            {selected.content.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          <div className="knowledge-takeaways">
            <strong>Key takeaways</strong>
            <ul>
              {selected.takeaways.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </article>
      ) : (
        <section className="knowledge-grid">
          {filtered.map((article) => (
            <article className="panel knowledge-card" key={article.title}>
              <div className="knowledge-card-top">
                <div className="crop-card-icon">{article.icon}</div>
                <span>{article.category}</span>
              </div>
              <h3>{article.title}</h3>
              <p>{article.description}</p>
              <div className="knowledge-card-bottom">
                <small>{article.read}</small>
                <button
                  type="button"
                  onClick={() => setSelected(article)}
                  aria-label={`Read ${article.title}`}
                >
                  Read article <ArrowUpRight size={15} />
                </button>
              </div>
            </article>
          ))}

          {!filtered.length && (
            <div className="panel chart-empty">
              <Search size={25} />
              <strong>No articles found</strong>
              <span>Try another search term or category.</span>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
