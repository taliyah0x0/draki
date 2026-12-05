# Study Bunny Bot 🐰

Demo Video: https://youtu.be/Ualh1NfZoE4

A study timer with a 3D plush bunny that lives on your phone, Tamagotchi style. Feed it, let it nap, and study together. While you study, the bunny's face fills the whole screen. Tap the phone and it turns scary, yells at you, eats one of your carrots, and sends a DIY robot dog walking across your desk.

While you focus, a cloud computer reads up on what you're studying and writes a quiz for your break. Right answers earn carrots.

## What's in this repo

| Folder | What it is |
|---|---|
| [`BunnyFocus-Expo/`](BunnyFocus-Expo/) | The phone app. Runs in **Expo Go** on iPhone or Android. |
| [`bunny-vercel/`](bunny-vercel/) | The study server: one Vercel function that runs the quiz-writing computer on boat.dev, using Context.dev to read the web. |
| [`robot/quadruped_wifi/`](robot/quadruped_wifi/) | Arduino sketch for an ESP32 quadruped that walks when the bunny catches you. |
| `index.html` | An earlier browser-only version of Bunny Focus. |

## How it fits together

```
 phone (Expo Go)                     Vercel                         boat.dev
┌──────────────────┐  study topic  ┌───────────────┐  starts   ┌──────────────────────┐
│  3D bunny + timer │ ────────────▶ │ bunny-vercel  │ ────────▶ │ cloud computer reads  │
│                   │ ◀──────────── │  (/api)       │ ◀──────── │ the topic via         │
│                   │   break quiz  └───────────────┘   quiz    │ Context.dev, writes   │
│                   │                                           │ quiz questions        │
│                   │  /walk  /stop (same Wi-Fi)                └──────────────────────┘
│                   │ ────────────▶  ESP32 robot dog
└──────────────────┘
```

## Features

- **A pet to look after:** a fluffy 3D bunny with Full, Happy and Energy meters. It levels up as you study and picks up a bow and then a cap as it grows.
- **Study timer:** one big **Start timer** button asks what you're studying, or tap **Skip, no quiz**. Adjust focus and break lengths right on the home screen.
- **The phone becomes the bunny:** during focus time the camera zooms in until the bunny's face, study glasses and all, fills the screen.
- **Getting caught:** tapping the screen or leaving the app turns the bunny scary. It yells, vibrates the phone and eats a carrot, then calms down about a second after you stop.
- **Break quizzes:** quizzes are written from real web pages about your topic, or from a lecture link or notes you paste in. They pop up on their own when a break starts or when you pause, skip or end.
- **Carrots:** earn them for finished sessions and right answers, lose them for getting caught, and spend them feeding the bunny.
- **Robot dog:** an ESP32 quadruped walks while the bunny is scary and stops when it calms down. The robot button on the home screen shows whether it's connected and has a **Test walk** button.

## Quick start

You need Node.js 22+, the **Expo Go** app (SDK 58) on your phone, and a deployed study server (see below).

```bash
cd BunnyFocus-Expo
npm install
cp .env.example .env      # then fill in your server address and app token
npx expo start --tunnel   # scan the QR code with your phone
```

More detail: [`BunnyFocus-Expo/README.md`](BunnyFocus-Expo/README.md).

### Study server

Deploy [`bunny-vercel/`](bunny-vercel/) to Vercel, with that folder as the project's root directory. Then set these environment variables:

| Variable | What it's for |
|---|---|
| `BOAT_API_KEY` | Starts the cloud computer that writes quizzes |
| `CONTEXT_DEV_API_KEY` | Lets that computer search and read the web |
| `APP_TOKEN` | A password you make up; the app sends it with every request |

Put the server's address (`https://YOUR-PROJECT.vercel.app/api`) and `APP_TOKEN` into `BunnyFocus-Expo/.env`. The API keys stay on Vercel and never reach the phone. `.env` is gitignored. Full steps: [`bunny-vercel/README.md`](bunny-vercel/README.md).

### Robot dog

1. Open `robot/quadruped_wifi/quadruped_wifi.ino` in the Arduino IDE. You need the ESP32 board package and the **ESP32Servo** library.
2. Set `WIFI_SSID` and `WIFI_PASS` to your Wi-Fi, which must be a 2.4 GHz network. Don't commit your real password.
3. Upload it once over USB. After that the robot runs on its own power.
4. Keep the phone on the same Wi-Fi. The app finds the robot at `robodog.local` and then remembers its IP. If it can't, type the IP into the robot screen in the app.

What the sketch does:

| | |
|---|---|
| `http://robodog.local/` | A test page with walk, stop, turn and speed buttons |
| `/walk`, `/stop`, `/status` | What the app calls; `/status` returns JSON |
| `/cmd?c=w` | Any serial command: `w` `s` `a` `d` `q` `e` `x` `+` `-` |
| Safety stop | If the app started a walk and goes quiet for 20 s (`WALK_TIMEOUT_MS`), the robot stops by itself |
| No Wi-Fi? | After 15 s it makes its own network, **RoboDog** (password `bunnyfocus`), at `http://192.168.4.1` |
| `AUTOSTART_WALK` | `false` by default, so the robot stands still at power-on |
| `USE_BLUETOOTH` | Optional Bluetooth serial control; needs the **Huge APP** partition scheme |

## Built with

Expo SDK 58 and React Native, Three.js (the bunny is drawn with layered fur shells in a WebView), Vercel functions, boat.dev, Context.dev, and an ESP32 with ESP32Servo.
