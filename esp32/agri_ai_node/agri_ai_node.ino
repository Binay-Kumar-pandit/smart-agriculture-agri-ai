/*
 * Agri AI — Optimized ESP32 Sensor Node with 192.168.4.1 Wi-Fi Setup Portal
 * Hardware:
 *   - ESP32 DevKit
 *   - DHT11 (DATA -> GPIO 4, VCC -> 3.3V, GND -> GND)
 *   - Capacitive Soil Moisture Sensor (AOUT -> GPIO 34, VCC -> 3.3V, GND -> GND)
 *
 * Libraries required (Arduino IDE -> Library Manager):
 *   - "DHT sensor library" by Adafruit
 *   - "Adafruit Unified Sensor"
 *   (WiFi, WiFiClientSecure, HTTPClient, WebServer, DNSServer, Preferences are built-in to ESP32 core)
 *
 * First-time Wi-Fi / Hotspot Setup:
 *   1. Power on ESP32 -> connect your phone/laptop to Wi-Fi: "AgriAI-ESP32-Setup"
 *   2. Open http://192.168.4.1 in browser
 *   3. Pick your mobile hotspot / Wi-Fi, enter password, calibrate if needed, click Save & Connect
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <Preferences.h>
#include <DHT.h>
#include <math.h>

// ---------------- Pin & Sensor Config ----------------
#define DHT_PIN 4
#define DHT_TYPE DHT11
#define SOIL_PIN 34
#define BOOT_BTN_PIN 0

const unsigned long UPLOAD_INTERVAL_MS = 60000;     // Upload every 1 minute
const unsigned long AP_AUTO_OFF_MS = 180000;        // Keep 192.168.4.1 AP active 3 min after Wi-Fi connects
const unsigned long WIFI_RETRY_INTERVAL_MS = 15000; // Retry Wi-Fi every 15s if disconnected

// ---------------- Supabase Config ----------------
const char* SUPABASE_REST_URL = "https://YOUR_PROJECT.supabase.co/rest/v1/sensor_readings";
const char* SUPABASE_ANON_KEY = "YOUR_SUPABASE_PUBLISHABLE_KEY";

// ---------------- AP Config (192.168.4.1) ----------------
const char* AP_SSID = "AgriAI-ESP32-Setup";
const IPAddress AP_IP(192, 168, 4, 1);
const IPAddress AP_GW(192, 168, 4, 1);
const IPAddress AP_MASK(255, 255, 255, 0);

DHT dht(DHT_PIN, DHT_TYPE);
Preferences prefs;
WebServer server(80);
DNSServer dnsServer;

// Stored settings
String wifiSsid = "";
String wifiPass = "";
String deviceId = "esp32-field-1";
int soilDryRaw = 3200;
int soilWetRaw = 1350;

// Runtime state
bool apActive = false;
unsigned long apStartedAt = 0;
unsigned long wifiConnectedAt = 0;
unsigned long lastUploadAt = 0;
unsigned long lastWifiCheckAt = 0;
unsigned long bootBtnPressedAt = 0;

float lastTemp = NAN;
float lastHum = NAN;
int lastSoilPct = 0;
int lastSoilRaw = 0;
bool dbConnected = false;
String lastUploadStatus = "Waiting for first upload";
int lastHttpCode = 0;

// ---------------- Helpers ----------------
String htmlEscape(const String& s) {
  String out = s;
  out.replace("&", "&amp;");
  out.replace("<", "&lt;");
  out.replace(">", "&gt;");
  out.replace("\"", "&quot;");
  return out;
}

// Read 12 ADC samples, sort, and average the middle 8 (trimmed mean) for clean soil readings
int readFilteredSoilRaw() {
  const int N = 12;
  int samples[N];
  for (int i = 0; i < N; i++) {
    samples[i] = analogRead(SOIL_PIN);
    delay(15);
  }
  for (int i = 0; i < N - 1; i++) {
    for (int j = i + 1; j < N; j++) {
      if (samples[j] < samples[i]) {
        int tmp = samples[i];
        samples[i] = samples[j];
        samples[j] = tmp;
      }
    }
  }
  long sum = 0;
  for (int i = 2; i < N - 2; i++) {
    sum += samples[i];
  }
  return (int)(sum / (N - 4));
}

int soilRawToPercent(int raw) {
  if (soilDryRaw == soilWetRaw) return 0;
  int pct = map(raw, soilDryRaw, soilWetRaw, 0, 100);
  return constrain(pct, 0, 100);
}

void readSensors() {
  float t = NAN;
  float h = NAN;
  for (int attempt = 0; attempt < 3; attempt++) {
    t = dht.readTemperature();
    h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) break;
    delay(250);
  }

  if (!isnan(t) && t > -20.0 && t < 80.0) lastTemp = roundf(t * 10.0f) / 10.0f;
  if (!isnan(h) && h >= 0.0 && h <= 100.0) lastHum = roundf(h * 10.0f) / 10.0f;

  lastSoilRaw = readFilteredSoilRaw();
  lastSoilPct = soilRawToPercent(lastSoilRaw);
}

bool uploadToSupabase() {
  readSensors();

  if (WiFi.status() != WL_CONNECTED) {
    dbConnected = false;
    lastUploadStatus = "Skipped: Wi-Fi not connected";
    return false;
  }

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  http.setTimeout(10000);
  if (!http.begin(client, SUPABASE_REST_URL)) {
    dbConnected = false;
    lastUploadStatus = "HTTP begin failed";
    return false;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("apikey", SUPABASE_ANON_KEY);
  http.addHeader("Authorization", String("Bearer ") + SUPABASE_ANON_KEY);
  http.addHeader("Prefer", "return=minimal");

  String tempJson = isnan(lastTemp) ? "null" : String(lastTemp, 1);
  String humJson = isnan(lastHum) ? "null" : String(lastHum, 1);

  String payload = "{";
  payload += "\"device_id\":\"" + deviceId + "\",";
  payload += "\"temperature\":" + tempJson + ",";
  payload += "\"humidity\":" + humJson + ",";
  payload += "\"soil_moisture\":" + String(lastSoilPct) + ",";
  payload += "\"soil_moisture_raw\":" + String(lastSoilRaw);
  payload += "}";

  int code = http.POST(payload);
  lastHttpCode = code;

  if (code >= 200 && code < 300) {
    dbConnected = true;
    lastUploadStatus = "CONNECTED (HTTP " + String(code) + ")";
    Serial.printf("[Supabase] Uploaded %s -> HTTP %d\n", payload.c_str(), code);
    http.end();
    return true;
  } else {
    dbConnected = false;
    String errBody = http.getString();
    lastUploadStatus = "ERROR (HTTP " + String(code) + ")";
    Serial.printf("[Supabase] Error %d: %s\n", code, errBody.c_str());
    http.end();
    return false;
  }
}

void startPortal() {
  if (apActive) return;
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAPConfig(AP_IP, AP_GW, AP_MASK);
  WiFi.softAP(AP_SSID);
  dnsServer.start(53, "*", AP_IP);
  apActive = true;
  apStartedAt = millis();
  Serial.printf("[AP] Started '%s' at http://192.168.4.1\n", AP_SSID);
}

void stopPortal() {
  if (!apActive) return;
  dnsServer.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_STA);
  apActive = false;
  Serial.println("[AP] Stopped setup AP (Wi-Fi active)");
}

void connectWifi() {
  if (wifiSsid.length() == 0) {
    Serial.println("[WiFi] No saved SSID. Use http://192.168.4.1 to configure.");
    startPortal();
    return;
  }

  Serial.printf("[WiFi] Connecting to '%s'...\n", wifiSsid.c_str());
  WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 12000) {
    server.handleClient();
    if (apActive) dnsServer.processNextRequest();
    delay(200);
  }

  if (WiFi.status() == WL_CONNECTED) {
    wifiConnectedAt = millis();
    Serial.printf("[WiFi] Connected! IP: %s (RSSI %d dBm)\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI());
  } else {
    Serial.println("[WiFi] Connection failed. Opening AP at http://192.168.4.1");
    startPortal();
  }
}

// ---------------- Web Portal Handlers (192.168.4.1) ----------------
void handleRoot() {
  readSensors();

  int n = WiFi.scanNetworks();
  String options = "";
  for (int i = 0; i < n; i++) {
    String s = WiFi.SSID(i);
    if (s.length() == 0) continue;
    options += "<option value=\"" + htmlEscape(s) + "\"";
    if (s == wifiSsid) options += " selected";
    options += ">" + htmlEscape(s) + " (" + String(WiFi.RSSI(i)) + " dBm)</option>";
  }
  WiFi.scanDelete();

  String wifiState = WiFi.status() == WL_CONNECTED
    ? "<span style='color:#6ee7b7'>Connected</span> to " + htmlEscape(WiFi.SSID()) + " (" + WiFi.localIP().toString() + ")"
    : "<span style='color:#fda4af'>Not connected</span>";
  String dbBadge = dbConnected
    ? "<span style='color:#6ee7b7;font-weight:700'>DATABASE CONNECTED</span> · " + htmlEscape(lastUploadStatus)
    : "<span style='color:#fbbf24;font-weight:700'>DATABASE NOT SYNCED</span> · " + htmlEscape(lastUploadStatus);

  String html = R"rawliteral(<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Agri AI ESP32 Setup</title>
<style>
body{margin:0;padding:18px;font-family:system-ui,-apple-system,sans-serif;background:#07140f;color:#eff8f0}
.wrap{max-width:480px;margin:0 auto}
.card{background:#10251a;border:1px solid #294b37;border-radius:16px;padding:18px;margin-bottom:14px}
h1{margin:0 0 4px;font-size:22px;color:#a3e635}
.sub{color:#91a79a;font-size:12px;margin-bottom:12px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
.stat{background:#0a1b12;border:1px solid #1f3c2b;border-radius:10px;padding:10px;text-align:center}
.stat b{display:block;font-size:18px;color:#a3e635}
.stat small{font-size:10px;color:#91a79a}
label{display:block;font-size:12px;color:#b8cbbd;margin:10px 0 4px;font-weight:600}
input,select{width:100%;box-sizing:border-box;padding:10px;border-radius:9px;border:1px solid #2a4c38;background:#091a11;color:#eff8f0;font-size:14px}
.row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
button{width:100%;margin-top:12px;padding:11px;border:0;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer}
.btn-primary{background:#a3e635;color:#0b1a10}
.btn-sec{background:#193526;color:#eff8f0;border:1px solid #2c523c}
.btn-warn{background:#4c1d24;color:#fda4af}
.info{font-size:12px;color:#9cb3a4;line-height:1.7}
</style></head><body><div class="wrap">
<div class="card">
  <h1>Agri AI · ESP32</h1>
  <div class="sub">Hotspot / Wi-Fi &amp; Supabase Status Portal (192.168.4.1)</div>
  <div class="info"><b>Wi-Fi:</b> )rawliteral" + wifiState + R"rawliteral(<br><b>Supabase DB:</b> )rawliteral" + dbBadge + R"rawliteral(</div>
  <div class="grid">
    <div class="stat"><b>)rawliteral" + (isnan(lastTemp) ? String("--") : String(lastTemp, 1) + "&deg;C") + R"rawliteral(</b><small>Temp</small></div>
    <div class="stat"><b>)rawliteral" + (isnan(lastHum) ? String("--") : String(lastHum, 0) + "%") + R"rawliteral(</b><small>Humidity</small></div>
    <div class="stat"><b>)rawliteral" + String(lastSoilPct) + "%</b><small>Soil (" + String(lastSoilRaw) + R"rawliteral( raw)</small></div>
  </div>
  <form method="POST" action="/upload"><button class="btn-sec" type="submit">Send Test Reading Now</button></form>
</div>
<div class="card">
  <form method="POST" action="/save">
    <label>Select Nearby Wi-Fi / Phone Hotspot</label>
    <select onchange="document.getElementById('ssid').value=this.value">
      <option value="">-- Choose scanned network --</option>)rawliteral" + options + R"rawliteral(
    </select>
    <label>Wi-Fi / Hotspot Name (SSID)</label>
    <input id="ssid" name="ssid" required value=")rawliteral" + htmlEscape(wifiSsid) + R"rawliteral(" placeholder="Enter hotspot name">
    <label>Wi-Fi Password</label>
    <input name="pass" type="password" value=")rawliteral" + htmlEscape(wifiPass) + R"rawliteral(" placeholder="Leave empty if open hotspot">
    <label>Device ID</label>
    <input name="device" value=")rawliteral" + htmlEscape(deviceId) + R"rawliteral(">
    <div class="row">
      <div><label>Soil Dry ADC</label><input name="dry" type="number" value=")rawliteral" + String(soilDryRaw) + R"rawliteral("></div>
      <div><label>Soil Wet ADC</label><input name="wet" type="number" value=")rawliteral" + String(soilWetRaw) + R"rawliteral("></div>
    </div>
    <button class="btn-primary" type="submit">Save &amp; Connect</button>
  </form>
  <form method="POST" action="/reset"><button class="btn-warn" type="submit">Forget Saved Wi-Fi</button></form>
</div>
</div></body></html>)rawliteral";

  server.send(200, "text/html", html);
}

void handleSave() {
  if (server.hasArg("ssid")) wifiSsid = server.arg("ssid");
  if (server.hasArg("pass")) wifiPass = server.arg("pass");
  if (server.hasArg("device") && server.arg("device").length() > 0) {
    deviceId = server.arg("device");
  }
  if (server.hasArg("dry")) soilDryRaw = server.arg("dry").toInt();
  if (server.hasArg("wet")) soilWetRaw = server.arg("wet").toInt();

  prefs.begin("agriai", false);
  prefs.putString("ssid", wifiSsid);
  prefs.putString("pass", wifiPass);
  prefs.putString("device", deviceId);
  prefs.putInt("dry", soilDryRaw);
  prefs.putInt("wet", soilWetRaw);
  prefs.end();

  server.send(200, "text/html",
    "<html><body style='background:#07140f;color:#eff8f0;font-family:sans-serif;padding:24px'>"
    "<h2 style='color:#a3e635'>Saved! Connecting to Wi-Fi...</h2>"
    "<p>Your ESP32 is connecting to <b>" + htmlEscape(wifiSsid) + "</b> and will upload every 1 minute.</p>"
    "<a href='/' style='color:#a3e635'>Back to portal</a></body></html>");

  delay(400);
  connectWifi();
  if (WiFi.status() == WL_CONNECTED) {
    uploadToSupabase();
    lastUploadAt = millis();
  }
}

void handleUploadNow() {
  uploadToSupabase();
  lastUploadAt = millis();
  server.sendHeader("Location", "/");
  server.send(303);
}

void handleReset() {
  prefs.begin("agriai", false);
  prefs.clear();
  prefs.end();
  wifiSsid = "";
  wifiPass = "";
  WiFi.disconnect(true);
  startPortal();
  server.sendHeader("Location", "/");
  server.send(303);
}

// ---------------- Setup & Loop ----------------
void setup() {
  Serial.begin(115200);
  pinMode(BOOT_BTN_PIN, INPUT_PULLUP);
  analogReadResolution(12);
  dht.begin();

  prefs.begin("agriai", true);
  wifiSsid = prefs.getString("ssid", "");
  wifiPass = prefs.getString("pass", "");
  deviceId = prefs.getString("device", "esp32-field-1");
  soilDryRaw = prefs.getInt("dry", 3200);
  soilWetRaw = prefs.getInt("wet", 1350);
  prefs.end();

  startPortal();

  server.on("/", HTTP_GET, handleRoot);
  server.on("/save", HTTP_POST, handleSave);
  server.on("/upload", HTTP_POST, handleUploadNow);
  server.on("/reset", HTTP_POST, handleReset);
  server.onNotFound(handleRoot);
  server.begin();

  connectWifi();
  if (WiFi.status() == WL_CONNECTED) {
    uploadToSupabase();
    lastUploadAt = millis();
  }
}

void loop() {
  server.handleClient();
  if (apActive) {
    dnsServer.processNextRequest();
  }

  unsigned long now = millis();

  // Hold BOOT (GPIO 0) for 2 seconds to re-open 192.168.4.1 setup AP anytime
  if (digitalRead(BOOT_BTN_PIN) == LOW) {
    if (bootBtnPressedAt == 0) {
      bootBtnPressedAt = now;
    } else if (now - bootBtnPressedAt > 2000) {
      startPortal();
      bootBtnPressedAt = 0;
    }
  } else {
    bootBtnPressedAt = 0;
  }

  // Auto-disable AP 3 minutes after Wi-Fi connects to save power & reduce interference
  if (apActive && WiFi.status() == WL_CONNECTED && wifiConnectedAt > 0 &&
      (now - wifiConnectedAt > AP_AUTO_OFF_MS) && (now - apStartedAt > AP_AUTO_OFF_MS)) {
    stopPortal();
  }

  // Wi-Fi reconnect watchdog
  if (WiFi.status() != WL_CONNECTED && wifiSsid.length() > 0 &&
      now - lastWifiCheckAt >= WIFI_RETRY_INTERVAL_MS) {
    lastWifiCheckAt = now;
    connectWifi();
  }

  // Upload sensor reading every 60 seconds
  if (now - lastUploadAt >= UPLOAD_INTERVAL_MS) {
    lastUploadAt = now;
    uploadToSupabase();
  }
}
