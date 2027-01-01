import { useEffect, useState } from 'react'
import {
  Activity,
  Bot,
  Check,
  Copy,
  Cpu,
  Database,
  RefreshCw,
  ShieldCheck,
  Wifi,
} from 'lucide-react'
import { isSupabaseConfigured } from '../lib/supabase'
import { useSensors } from '../lib/sensorContext'

const supabaseUrlBase =
  import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, '') ||
  'https://YOUR_PROJECT.supabase.co'
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'YOUR_SUPABASE_PUBLISHABLE_KEY'

const esp32Code = `/*
 * Agri AI — Optimized ESP32 Sensor Node with 192.168.4.1 Wi-Fi Setup Portal
 * Hardware: DHT11 (GPIO 4) + Capacitive Soil Moisture (GPIO 34)
 * Setup: Connect to Wi-Fi "AgriAI-ESP32-Setup" -> open http://192.168.4.1
 */
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <Preferences.h>
#include <DHT.h>
#include <math.h>

#define DHT_PIN 4
#define DHT_TYPE DHT11
#define SOIL_PIN 34
#define BOOT_BTN_PIN 0

const unsigned long UPLOAD_INTERVAL_MS = 60000;
const unsigned long AP_AUTO_OFF_MS = 180000;
const unsigned long WIFI_RETRY_INTERVAL_MS = 15000;

const char* SUPABASE_REST_URL = "${supabaseUrlBase}/rest/v1/sensor_readings";
const char* SUPABASE_ANON_KEY = "${supabaseAnonKey}";

const char* AP_SSID = "AgriAI-ESP32-Setup";
const IPAddress AP_IP(192, 168, 4, 1);

DHT dht(DHT_PIN, DHT_TYPE);
Preferences prefs;
WebServer server(80);
DNSServer dnsServer;

String wifiSsid = "";
String wifiPass = "";
String deviceId = "esp32-field-1";
int soilDryRaw = 3200;
int soilWetRaw = 1350;

bool apActive = false, dbConnected = false;
unsigned long apStartedAt = 0, wifiConnectedAt = 0, lastUploadAt = 0, lastWifiCheckAt = 0, bootBtnPressedAt = 0;
float lastTemp = NAN, lastHum = NAN;
int lastSoilPct = 0, lastSoilRaw = 0;
String lastUploadStatus = "Waiting for first upload";

String htmlEscape(const String& s) {
  String out = s;
  out.replace("&", "&amp;"); out.replace("<", "&lt;");
  out.replace(">", "&gt;"); out.replace("\\"", "&quot;");
  return out;
}

int readFilteredSoilRaw() {
  const int N = 12;
  int samples[N];
  for (int i = 0; i < N; i++) { samples[i] = analogRead(SOIL_PIN); delay(15); }
  for (int i = 0; i < N - 1; i++)
    for (int j = i + 1; j < N; j++)
      if (samples[j] < samples[i]) { int t = samples[i]; samples[i] = samples[j]; samples[j] = t; }
  long sum = 0;
  for (int i = 2; i < N - 2; i++) sum += samples[i];
  return (int)(sum / (N - 4));
}

void readSensors() {
  float t = NAN, h = NAN;
  for (int i = 0; i < 3; i++) {
    t = dht.readTemperature(); h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) break;
    delay(250);
  }
  if (!isnan(t) && t > -20 && t < 80) lastTemp = roundf(t * 10.0f) / 10.0f;
  if (!isnan(h) && h >= 0 && h <= 100) lastHum = roundf(h * 10.0f) / 10.0f;
  lastSoilRaw = readFilteredSoilRaw();
  lastSoilPct = soilDryRaw == soilWetRaw ? 0 : constrain(map(lastSoilRaw, soilDryRaw, soilWetRaw, 0, 100), 0, 100);
}

bool uploadToSupabase() {
  readSensors();
  if (WiFi.status() != WL_CONNECTED) { lastUploadStatus = "Skipped: Wi-Fi disconnected"; return false; }

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.setTimeout(10000);
  if (!http.begin(client, SUPABASE_REST_URL)) return false;

  http.addHeader("Content-Type", "application/json");
  http.addHeader("apikey", SUPABASE_ANON_KEY);
  http.addHeader("Authorization", String("Bearer ") + SUPABASE_ANON_KEY);
  http.addHeader("Prefer", "return=minimal");

  String payload = "{\\"device_id\\":\\"" + deviceId + "\\",\\"temperature\\":" +
    (isnan(lastTemp) ? "null" : String(lastTemp, 1)) + ",\\"humidity\\":" +
    (isnan(lastHum) ? "null" : String(lastHum, 1)) + ",\\"soil_moisture\\":" +
    String(lastSoilPct) + ",\\"soil_moisture_raw\\":" + String(lastSoilRaw) + "}";

  int code = http.POST(payload);
  dbConnected = (code >= 200 && code < 300);
  lastUploadStatus = dbConnected ? "CONNECTED (HTTP " + String(code) + ")" : "ERROR (HTTP " + String(code) + ")";
  Serial.printf("[Supabase] %s -> %d\\n", payload.c_str(), code);
  http.end();
  return code >= 200 && code < 300;
}

void startPortal() {
  if (apActive) return;
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAPConfig(AP_IP, AP_IP, IPAddress(255, 255, 255, 0));
  WiFi.softAP(AP_SSID);
  dnsServer.start(53, "*", AP_IP);
  apActive = true;
  apStartedAt = millis();
}

void connectWifi() {
  if (wifiSsid.length() == 0) { startPortal(); return; }
  WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 12000) {
    server.handleClient();
    if (apActive) dnsServer.processNextRequest();
    delay(200);
  }
  if (WiFi.status() == WL_CONNECTED) wifiConnectedAt = millis();
  else startPortal();
}

void handleRoot() {
  readSensors();
  int n = WiFi.scanNetworks();
  String opts = "";
  for (int i = 0; i < n; i++) {
    String s = WiFi.SSID(i);
    if (!s.length()) continue;
    opts += "<option value='" + htmlEscape(s) + "'>" + htmlEscape(s) + " (" + String(WiFi.RSSI(i)) + " dBm)</option>";
  }
  WiFi.scanDelete();
  String html = "<html><head><meta name='viewport' content='width=device-width,initial-scale=1'><style>"
    "body{font-family:sans-serif;background:#07140f;color:#eff8f0;padding:18px;max-width:460px;margin:auto}"
    ".c{background:#10251a;border:1px solid #294b37;border-radius:14px;padding:16px;margin-bottom:12px}"
    "input,select,button{width:100%;padding:10px;margin:6px 0;border-radius:8px;box-sizing:border-box}"
    "input,select{background:#091a11;color:#eff8f0;border:1px solid #2a4c38}"
    "button{background:#a3e635;color:#0b1a10;border:0;font-weight:700}</style></head><body>"
    "<div class='c'><h2 style='color:#a3e635;margin:0'>Agri AI ESP32</h2>"
    "<p>Wi-Fi: " + (WiFi.status() == WL_CONNECTED ? "Connected (" + WiFi.localIP().toString() + ")" : "Not connected") +
    "<br>Database: " + (dbConnected ? "<b style='color:#6ee7b7'>CONNECTED</b>" : "<b style='color:#fbbf24'>NOT SYNCED</b>") + " (" + htmlEscape(lastUploadStatus) + ")"
    "<br>Temp: " + String(lastTemp,1) + "C | Hum: " + String(lastHum,0) + "% | Soil: " + String(lastSoilPct) + "% (" + String(lastSoilRaw) + ")</p>"
    "<form method='POST' action='/upload'><button>Send Reading Now</button></form></div>"
    "<div class='c'><form method='POST' action='/save'>"
    "<select onchange=\\"document.getElementById('s').value=this.value\\"><option value=''>Select Hotspot / Wi-Fi</option>" + opts + "</select>"
    "<input id='s' name='ssid' required value='" + htmlEscape(wifiSsid) + "' placeholder='Hotspot SSID'>"
    "<input name='pass' type='password' value='" + htmlEscape(wifiPass) + "' placeholder='Hotspot Password'>"
    "<input name='device' value='" + htmlEscape(deviceId) + "' placeholder='Device ID'>"
    "<input name='dry' type='number' value='" + String(soilDryRaw) + "' placeholder='Soil Dry ADC'>"
    "<input name='wet' type='number' value='" + String(soilWetRaw) + "' placeholder='Soil Wet ADC'>"
    "<button>Save &amp; Connect</button></form></div></body></html>";
  server.send(200, "text/html", html);
}

void handleSave() {
  if (server.hasArg("ssid")) wifiSsid = server.arg("ssid");
  if (server.hasArg("pass")) wifiPass = server.arg("pass");
  if (server.hasArg("device") && server.arg("device").length()) deviceId = server.arg("device");
  if (server.hasArg("dry")) soilDryRaw = server.arg("dry").toInt();
  if (server.hasArg("wet")) soilWetRaw = server.arg("wet").toInt();
  prefs.begin("agriai", false);
  prefs.putString("ssid", wifiSsid); prefs.putString("pass", wifiPass);
  prefs.putString("device", deviceId); prefs.putInt("dry", soilDryRaw); prefs.putInt("wet", soilWetRaw);
  prefs.end();
  server.send(200, "text/html", "Saved! Connecting...");
  delay(400);
  connectWifi();
  if (WiFi.status() == WL_CONNECTED) { uploadToSupabase(); lastUploadAt = millis(); }
}

void setup() {
  Serial.begin(115200);
  pinMode(BOOT_BTN_PIN, INPUT_PULLUP);
  analogReadResolution(12);
  dht.begin();
  prefs.begin("agriai", true);
  wifiSsid = prefs.getString("ssid", ""); wifiPass = prefs.getString("pass", "");
  deviceId = prefs.getString("device", "esp32-field-1");
  soilDryRaw = prefs.getInt("dry", 3200); soilWetRaw = prefs.getInt("wet", 1350);
  prefs.end();
  startPortal();
  server.on("/", HTTP_GET, handleRoot);
  server.on("/save", HTTP_POST, handleSave);
  server.on("/upload", HTTP_POST, [](){ uploadToSupabase(); lastUploadAt = millis(); server.sendHeader("Location", "/"); server.send(303); });
  server.onNotFound(handleRoot);
  server.begin();
  connectWifi();
  if (WiFi.status() == WL_CONNECTED) { uploadToSupabase(); lastUploadAt = millis(); }
}

void loop() {
  server.handleClient();
  if (apActive) dnsServer.processNextRequest();
  unsigned long now = millis();
  if (digitalRead(BOOT_BTN_PIN) == LOW) {
    if (!bootBtnPressedAt) bootBtnPressedAt = now;
    else if (now - bootBtnPressedAt > 2000) { startPortal(); bootBtnPressedAt = 0; }
  } else bootBtnPressedAt = 0;

  if (apActive && WiFi.status() == WL_CONNECTED && wifiConnectedAt && now - wifiConnectedAt > AP_AUTO_OFF_MS && now - apStartedAt > AP_AUTO_OFF_MS) {
    dnsServer.stop(); WiFi.softAPdisconnect(true); WiFi.mode(WIFI_STA); apActive = false;
  }
  if (WiFi.status() != WL_CONNECTED && wifiSsid.length() && now - lastWifiCheckAt >= WIFI_RETRY_INTERVAL_MS) {
    lastWifiCheckAt = now; connectWifi();
  }
  if (now - lastUploadAt >= UPLOAD_INTERVAL_MS) { lastUploadAt = now; uploadToSupabase(); }
}`

export default function Settings() {
  const {
    connected,
    error,
    readings,
    latest,
    realtimeStatus,
    lastSyncedAt,
    refresh,
    refreshing,
  } = useSensors()

  const [aiStatus, setAiStatus] = useState<{
    checked: boolean
    configured: boolean
    provider: string | null
    model: string | null
    diagnostic: string | null
  }>({
    checked: false,
    configured: false,
    provider: null,
    model: null,
    diagnostic: null,
  })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/chat')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || ''
        if (!contentType.includes('application/json')) {
          return {
            __diagnostic:
              'Cloudflare Pages Function /api/chat is not active (server returned HTML instead of JSON). In Cloudflare Pages Settings -> Build, set Root directory to "agri-ai" so functions/api/chat.ts deploys.',
          }
        }
        return res.json()
      })
      .then((data) => {
        if (!active || !data) return
        if (data.__diagnostic) {
          setAiStatus({
            checked: true,
            configured: false,
            provider: null,
            model: null,
            diagnostic: data.__diagnostic,
          })
          return
        }
        setAiStatus({
          checked: true,
          configured: Boolean(data.configured),
          provider: data.provider ?? null,
          model: data.model ?? null,
          diagnostic: data.configured
            ? null
            : 'Endpoint /api/chat is active, but GROQ_API_KEY or OPENAI_API_KEY is missing in Production environment variables.',
        })
      })
      .catch((err) => {
        if (active) {
          setAiStatus({
            checked: true,
            configured: false,
            provider: null,
            model: null,
            diagnostic:
              err instanceof Error ? err.message : 'Unable to reach /api/chat.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [])

  const copySketch = async () => {
    try {
      await navigator.clipboard.writeText(esp32Code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="page-enter settings-page">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="section-overline">SYSTEM DIAGNOSTICS &amp; HARDWARE</span>
            <h2>Platform settings</h2>
            <p>
              Verify Supabase sensor telemetry, Groq/OpenAI backend status, and
              ESP32 192.168.4.1 Wi-Fi setup firmware.
            </p>
          </div>

          <button
            className="refresh-button"
            onClick={() => void refresh()}
            disabled={refreshing}
            type="button"
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            Re-check connection
          </button>
        </div>

        <div className="settings-status-grid">
          <article className="panel settings-card">
            <div className="settings-card-head">
              <div className="metric-icon metric-green-icon">
                <Database size={19} />
              </div>
              <span
                className={`status-pill ${
                  connected ? 'pill-ok' : 'pill-warn'
                }`}
              >
                {connected
                  ? 'Connected'
                  : isSupabaseConfigured
                    ? 'Query Error'
                    : 'Not Configured'}
              </span>
            </div>
            <h3>Supabase PostgreSQL</h3>
            <p>
              {error
                ? error
                : connected
                  ? `Receiving data from table sensor_readings (${readings.length} recent records loaded).`
                  : 'Waiting for database verification.'}
            </p>
            <div className="settings-meta">
              <span>
                <Wifi size={13} /> Realtime:{' '}
                <strong>{realtimeStatus}</strong>
              </span>
              <span>
                <Activity size={13} /> Last sync:{' '}
                <strong>
                  {lastSyncedAt
                    ? new Date(lastSyncedAt).toLocaleTimeString()
                    : '--'}
                </strong>
              </span>
            </div>
          </article>

          <article className="panel settings-card">
            <div className="settings-card-head">
              <div className="metric-icon metric-lime-icon">
                <Bot size={19} />
              </div>
              <span
                className={`status-pill ${
                  aiStatus.configured ? 'pill-ok' : 'pill-info'
                }`}
              >
                {!aiStatus.checked
                  ? 'Checking...'
                  : aiStatus.configured
                    ? `${aiStatus.provider?.toUpperCase() ?? 'LLM'} Active`
                    : 'Local Analyzer Mode'}
              </span>
            </div>
            <h3>AI Chat Backend</h3>
            <p>
              {aiStatus.configured
                ? `Connected securely on server via ${aiStatus.provider} (${aiStatus.model}). Strictly scoped to agriculture and farm sensor data.`
                : aiStatus.diagnostic ||
                  'Add GROQ_API_KEY or OPENAI_API_KEY in Cloudflare Pages Production Secrets and redeploy.'}
            </p>
            <div className="settings-meta">
              <span>
                <ShieldCheck size={13} /> Endpoint:{' '}
                <strong>/api/chat</strong>
              </span>
              <span>Keys stay server-side only</span>
            </div>
          </article>

          <article className="panel settings-card">
            <div className="settings-card-head">
              <div className="metric-icon metric-orange-icon">
                <Cpu size={19} />
              </div>
              <span
                className={`status-pill ${
                  latest ? 'pill-ok' : 'pill-info'
                }`}
              >
                {latest ? 'Data Present' : 'Awaiting Hardware'}
              </span>
            </div>
            <h3>ESP32 Sensor Node</h3>
            <p>
              DHT11 + trimmed-mean Capacitive Soil Moisture with{' '}
              <code>192.168.4.1</code> Hotspot Wi-Fi portal and HTTPS upload every
              60s.
            </p>
            <div className="settings-meta">
              <span>
                Device:{' '}
                <strong>{latest?.device_id || 'Default node'}</strong>
              </span>
              <span>
                Latest:{' '}
                <strong>
                  {latest
                    ? new Date(latest.recorded_at).toLocaleString()
                    : 'None'}
                </strong>
              </span>
            </div>
          </article>
        </div>
      </section>

      <section className="panel settings-code-panel">
        <div className="panel-heading">
          <div>
            <span className="section-overline">HARDWARE INTEGRATION</span>
            <h3>ESP32 Sketch with 192.168.4.1 Hotspot Setup</h3>
          </div>

          <button
            className="refresh-button"
            onClick={() => void copySketch()}
            type="button"
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied' : 'Copy code'}
          </button>
        </div>

        <p className="settings-code-note">
          Full sketch is also saved at{' '}
          <code>esp32/agri_ai_node/agri_ai_node.ino</code>. After flashing,
          connect your phone to Wi-Fi <code>AgriAI-ESP32-Setup</code> and open{' '}
          <code>http://192.168.4.1</code> to choose your mobile hotspot, enter
          its password, calibrate dry/wet soil ADC values, and send a test
          reading. Hold the ESP32 <code>BOOT</code> button for 2 seconds anytime
          to re-open <code>192.168.4.1</code>.
        </p>

        <pre className="code-block">
          <code>{esp32Code}</code>
        </pre>
      </section>
    </div>
  )
}
