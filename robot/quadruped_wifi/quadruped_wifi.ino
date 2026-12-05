/*
  8-servo quadruped walk gait for ESP32  —  now with Wi-Fi control for Bunny Focus
  ---------------------------------------------------------------------------------
  Layout: 2 servos per leg (hip = swings leg forward/back, knee = lifts foot)
  Gait:   walk - one leg at a time, a quarter cycle apart (trot settings noted below)

  What's new:
    - Joins your Wi-Fi and answers at  http://robodog.local  (or the IP printed on Serial)
    - Bunny Focus sends /walk when the bunny catches you, and /stop when it calms down
    - Stands still at power-on and waits for a command (no more auto-walk)
    - Safety: stops by itself if no walk command arrives for WALK_TIMEOUT_MS
    - Open http://robodog.local in any browser on the same Wi-Fi for test buttons

  Control (any of these):
    Browser / app:   http://robodog.local/walk   /stop   /cmd?c=w   /status
    USB Serial Monitor at 115200:  w s a d q e x + -
    Bluetooth "RoboDog" (optional, see USE_BLUETOOTH)
      w = forward     s = backward
      a = spin left   d = spin right
      q = arc left    e = arc right
      x = stop (stand)
      + / - = faster / slower

  Libraries: ESP32Servo (Library Manager). WiFi, WebServer and ESPmDNS come with the ESP32 core.
  The ESP32 only joins 2.4 GHz Wi-Fi networks.
*/

#include <ESP32Servo.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>

// ---------------- Wi-Fi ----------------
// Your home/school Wi-Fi (2.4 GHz). The phone running Bunny Focus must be on the same network.
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* HOSTNAME  = "robodog";             // -> http://robodog.local
// If the robot can't join your Wi-Fi within 15 s, it makes its own network instead.
// Join "RoboDog" from the phone (password below) and use http://192.168.4.1
const char* AP_NAME   = "RoboDog";
const char* AP_PASS   = "bunnyfocus";          // at least 8 characters

// Classic Bluetooth + Wi-Fi together needs more flash than the default partition has.
// To keep Bluetooth control too: set this to 1 AND pick Tools > Partition Scheme > "Huge APP".
// (Classic Bluetooth only works on the original ESP32, not S3/C3/C6.)
#define USE_BLUETOOTH 0
#if USE_BLUETOOTH
  #include "BluetoothSerial.h"
  BluetoothSerial SerialBT;
#endif

// Safety: when the app started the walk, stop if no walk command arrives for this long.
// Bunny Focus repeats the walk command every few seconds while the bunny stays scary.
// (Commands from Serial, Bluetooth or the test page aren't timed out.)
const unsigned long WALK_TIMEOUT_MS = 20000;
// Walk automatically at power-on like the old sketch? (false = stand and wait for the app)
const bool AUTOSTART_WALK = false;

WebServer server(80);

// ---------------- Pins ----------------
enum { FL, FR, RL, RR };                       // leg index
// Robot turned around 180 deg to face the other way:
// old front-left is now rear-right, old front-right is now rear-left, etc.
//                        FL  FR  RL  RR
const int HIP_PIN[4]  = {27, 25, 19, 13};
const int KNEE_PIN[4] = {32, 26, 23, 18};

// ---------------- Calibration ----------------
// Trim: small offsets (degrees) so every leg stands straight at "neutral".
int hipTrim[4]  = {0, 0, 0, 0};
int kneeTrim[4] = {0, 0, 0, 0};

// Direction: +1 or -1. Right-side servos are usually mounted mirrored.
// If a joint moves the wrong way, flip its sign here.
int hipDir[4]  = { 1, -1, -1,  1};   // hips on pins 27 & 25 are mounted mirrored, so their sign is flipped
int kneeDir[4] = {-1,  1, -1,  1};   // knees bend forwards

// ---------------- Gait tuning ----------------
const float STAND_HIP  = -60.0;  // thigh tilt while standing (deg from 90). Negative = backwards.
                                 // If the thighs tilt forwards instead, flip the sign.
// Crouched walk: knee stays deeply bent the whole cycle, only bending a bit
// further to lift each foot. Knee ranges from 63 (foot down) to 75 (foot up).
const float STAND_KNEE = -63.0;  // knee bend while standing (deg from 90)
const float STRIDE_MAX = 15.0;   // hip swing each way (deg)
const float LIFT       = 12.0;   // extra knee bend while foot is in the air
// Keep |STAND_KNEE| + LIFT at or under 75, or the servo limit (15..165) cuts off the lift.
const unsigned long UPDATE_MS = 20;            // 50 Hz update
unsigned long periodMs = 1200;                 // one full step cycle (all 4 legs)

// Walk gait: one leg at a time, a quarter cycle apart.
// Order: rear-left -> front-left -> rear-right -> front-right
//                              FL    FR    RL    RR
const float PHASE_OFFSET[4] = {0.25, 0.75, 0.00, 0.50};
const float SWING = 0.25;        // fraction of the cycle each foot is in the air
// For the old trot instead: PHASE_OFFSET = {0.0, 0.5, 0.5, 0.0} and SWING = 0.5
const float RAMP = 0.04;         // how fast speed changes (smooth start/stop)

// ---------------- State ----------------
Servo hipServo[4], kneeServo[4];
float targetL = 0, targetR = 0;  // commanded stride per side, -1..1
float strideL = 0, strideR = 0;  // smoothed stride actually used
float phase = 0;                 // 0..1 position in the step cycle
unsigned long lastUpdate = 0;
unsigned long lastMoveCmd = 0;   // when the last movement command arrived (for the safety stop)
char lastCmd = 'x';
bool fromApp = false;             // true while Bunny Focus is driving (only then does the safety stop apply)

// Safe servo range. Most hobby servos hit their internal end stop (and grind)
// before 0 or 180. Widen these slowly only if a servo is quiet at the limit.
const int SERVO_MIN = 15;
const int SERVO_MAX = 165;

// Write one leg using angles relative to neutral (0 = servo at 90 deg)
void writeLeg(int leg, float hipDeg, float kneeDeg) {
  int h = (int)constrain(90 + hipTrim[leg]  + hipDir[leg]  * hipDeg,  SERVO_MIN, SERVO_MAX);
  int k = (int)constrain(90 + kneeTrim[leg] + kneeDir[leg] * kneeDeg, SERVO_MIN, SERVO_MAX);
  hipServo[leg].write(h);
  kneeServo[leg].write(k);
}

void updateGait() {
  // Ease toward the commanded stride so the robot doesn't lurch
  strideL += constrain(targetL - strideL, -RAMP, RAMP);
  strideR += constrain(targetR - strideR, -RAMP, RAMP);

  float activity = max(fabs(strideL), fabs(strideR));
  if (activity > 0.01) {
    phase += (float)UPDATE_MS / periodMs;
    if (phase >= 1.0) phase -= 1.0;
  }
  // Fade the foot lift out as the robot slows, so all feet land when stopped
  float liftScale = constrain(activity * 3.0, 0.0, 1.0);

  for (int leg = 0; leg < 4; leg++) {
    float s = (leg == FL || leg == RL) ? strideL : strideR;
    float p = fmod(phase + PHASE_OFFSET[leg], 1.0);

    // Hip position x: -1 = fully back, +1 = fully forward.
    // Swing (foot in the air): quickly sweeps back -> forward.
    // Stance (foot on the ground): slowly pushes forward -> back, moving the body.
    float x, lift = 0;
    float liftDir = (STAND_KNEE < 0) ? -1.0 : 1.0;   // lift bends knee further
    if (p < SWING) {
      float t = p / SWING;
      x = -cos(PI * t);
      // sqrt makes the knee bend fast and stay bent longer, so the foot
      // clears the ground for most of the swing instead of just the middle
      lift = liftDir * LIFT * sqrt(sin(PI * t)) * liftScale;
    } else {
      float t = (p - SWING) / (1.0 - SWING);
      x = cos(PI * t);
    }
    float hipDeg = STAND_HIP + s * STRIDE_MAX * x;

    writeLeg(leg, hipDeg, STAND_KNEE + lift);
  }
}

bool isWalking() { return fabs(targetL) > 0.01 || fabs(targetR) > 0.01; }

// Returns true if the character was a real command
bool handleCommand(char c) {
  switch (c) {
    case 'w': targetL =  1.0; targetR =  1.0; break;   // forward
    case 's': targetL = -1.0; targetR = -1.0; break;   // backward
    case 'a': targetL = -0.7; targetR =  0.7; break;   // spin left
    case 'd': targetL =  0.7; targetR = -0.7; break;   // spin right
    case 'q': targetL =  0.4; targetR =  1.0; break;   // arc left
    case 'e': targetL =  1.0; targetR =  0.4; break;   // arc right
    case 'x': targetL =  0.0; targetR =  0.0; break;   // stop
    case '+': periodMs = max(400UL,  periodMs - 100); break;
    case '-': periodMs = min(2000UL, periodMs + 100); break;
    default: return false;                             // ignore newlines etc.
  }
  if (c != '+' && c != '-') { lastCmd = c; lastMoveCmd = millis(); }
  Serial.printf("cmd %c  L=%.1f R=%.1f period=%lums\n", c, targetL, targetR, periodMs);
  return true;
}

// ---------------- Web server ----------------
void sendJson(int code, const String& body) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
  server.send(code, "application/json", body);
}

String statusJson() {
  char buf[200];
  snprintf(buf, sizeof(buf),
           "{\"ok\":true,\"walking\":%s,\"cmd\":\"%c\",\"left\":%.2f,\"right\":%.2f,\"periodMs\":%lu,\"ip\":\"%s\"}",
           isWalking() ? "true" : "false", lastCmd, targetL, targetR, periodMs,
           (WiFi.getMode() == WIFI_AP ? WiFi.softAPIP() : WiFi.localIP()).toString().c_str());
  return String(buf);
}

const char TEST_PAGE[] PROGMEM = R"HTML(<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RoboDog</title><style>
body{font-family:system-ui,sans-serif;background:#ffbaff;color:#4a1450;text-align:center;margin:0;padding:20px}
h1{margin:6px 0 14px}.g{display:grid;grid-template-columns:repeat(3,90px);gap:10px;justify-content:center}
button{font:600 18px system-ui;border:0;border-radius:16px;padding:16px 0;background:#fff;color:#4a1450;box-shadow:0 4px 0 #ec8eec}
button.go{background:#4b3df5;color:#fff;box-shadow:0 4px 0 #2c1fb8}button.stop{background:#ff4f6d;color:#fff;box-shadow:0 4px 0 #b3223c}
#s{margin-top:16px;font-size:14px}
</style></head><body><h1>RoboDog</h1>
<div class="g"><button onclick="c('q')">Arc L</button><button class="go" onclick="c('w')">Walk</button><button onclick="c('e')">Arc R</button>
<button onclick="c('a')">Spin L</button><button class="stop" onclick="c('x')">Stop</button><button onclick="c('d')">Spin R</button>
<button onclick="c('-')">Slower</button><button onclick="c('s')">Back</button><button onclick="c('+')">Faster</button></div>
<div id="s">...</div>
<script>
async function c(k){try{const r=await fetch('/cmd?c='+encodeURIComponent(k));show(await r.json())}catch(e){document.getElementById('s').textContent='Not reachable'}}
function show(j){document.getElementById('s').textContent=(j.walking?'Walking':'Standing')+' · step '+j.periodMs+' ms · '+j.ip}
fetch('/status').then(r=>r.json()).then(show);
</script></body></html>)HTML";

void setupRoutes() {
  server.on("/", HTTP_GET, []() { server.send_P(200, "text/html", TEST_PAGE); });
  server.on("/status", HTTP_GET, []() { sendJson(200, statusJson()); });
  // Used by Bunny Focus
  server.on("/walk", HTTP_GET, []() { handleCommand('w'); fromApp = true;  sendJson(200, statusJson()); });
  server.on("/stop", HTTP_GET, []() { handleCommand('x'); fromApp = false; sendJson(200, statusJson()); });
  server.on("/cmd", HTTP_GET, []() {
    String c = server.arg("c");
    fromApp = false;
    if (c.length() != 1 || !handleCommand(c[0])) {
      sendJson(400, "{\"ok\":false,\"message\":\"use c=w,s,a,d,q,e,x,+,-\"}");
      return;
    }
    sendJson(200, statusJson());
  });
  server.onNotFound([]() {
    if (server.method() == HTTP_OPTIONS) {               // CORS preflight
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "*");
      server.send(204);
      return;
    }
    sendJson(404, "{\"ok\":false,\"message\":\"not found\"}");
  });
}

void startWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.setHostname(HOSTNAME);
  WiFi.setSleep(false);                                  // snappier replies
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.printf("Joining Wi-Fi \"%s\"", WIFI_SSID);
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 15000) {
    delay(250);
    Serial.print('.');
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("Wi-Fi OK. Open http://%s.local or http://%s\n", HOSTNAME, WiFi.localIP().toString().c_str());
  } else {
    WiFi.disconnect(true);
    WiFi.mode(WIFI_AP);
    WiFi.softAP(AP_NAME, AP_PASS);
    Serial.printf("Couldn't join Wi-Fi. Made network \"%s\" (password %s). Open http://%s\n",
                  AP_NAME, AP_PASS, WiFi.softAPIP().toString().c_str());
  }
  if (MDNS.begin(HOSTNAME)) MDNS.addService("http", "tcp", 80);
  setupRoutes();
  server.begin();
}

void setup() {
  Serial.begin(115200);
#if USE_BLUETOOTH
  SerialBT.begin("RoboDog");
#endif

  // 1) Move every servo to the initial (standing) position
  for (int leg = 0; leg < 4; leg++) {
    hipServo[leg].setPeriodHertz(50);
    kneeServo[leg].setPeriodHertz(50);
    hipServo[leg].attach(HIP_PIN[leg], 500, 2500);
    kneeServo[leg].attach(KNEE_PIN[leg], 500, 2500);
    writeLeg(leg, STAND_HIP, STAND_KNEE);   // stand pose
    delay(150);                     // stagger startup current (avoids brownout)
  }
  Serial.println("All servos at initial position");
  if (fabs(STAND_KNEE) + LIFT > 90 - SERVO_MIN)
    Serial.println("WARNING: STAND_KNEE + LIFT exceeds servo range; foot lift will be cut short");
  if (fabs(STAND_HIP) + STRIDE_MAX > 90 - SERVO_MIN)
    Serial.println("WARNING: STAND_HIP + STRIDE_MAX exceeds servo range; stride will be cut short");

  // 2) Join Wi-Fi (the robot keeps standing while this happens)
  startWifi();

  // 3) Either start walking like before, or stand and wait for the app
  phase = 0;
  if (AUTOSTART_WALK) handleCommand('w');
  Serial.println("Ready: waiting for /walk from Bunny Focus (or w/s/a/d/q/e/x/+/- here)");
  lastUpdate = millis();            // reset timer so the gait doesn't "catch up"
}

void loop() {
  while (Serial.available())   { if (handleCommand(Serial.read())) fromApp = false; }
#if USE_BLUETOOTH
  while (SerialBT.available()) { if (handleCommand(SerialBT.read())) fromApp = false; }
#endif
  server.handleClient();

  // Safety stop: walking but nobody has said "keep walking" for a while
  if (fromApp && isWalking() && millis() - lastMoveCmd > WALK_TIMEOUT_MS) {
    Serial.println("No walk command from the app for a while; stopping");
    handleCommand('x');
    fromApp = false;
  }

  // Fixed-rate update without delay(), so commands are always responsive
  if (millis() - lastUpdate >= UPDATE_MS) {
    lastUpdate += UPDATE_MS;
    updateGait();
  }
}
