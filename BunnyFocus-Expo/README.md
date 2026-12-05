# Bunny Focus for Expo Go

Run the study bunny on your iPhone (or Android phone) through the free **Expo Go** app. You don't need Xcode, an Apple developer account, or a particular iOS version.

## What you need

- A computer (Mac, Windows or Linux) with **Node.js 22 or newer** from [nodejs.org](https://nodejs.org) (choose the LTS download).
- **Expo Go** from the App Store (or Google Play). Update it if it's already installed: this project uses **Expo SDK 58**, and Expo Go only opens projects on the SDK version it supports.
- The phone and computer on the **same Wi-Fi** (or see "Different networks" below).

## Run it

1. Make your `.env`: copy `.env.example` to `.env` and fill in the study server address and token (see "The bunny's computer" below).
2. Open a terminal in the `BunnyFocus-Expo` folder.
   - Mac: right-click the folder in Finder → **New Terminal at Folder**.
   - Windows: open the folder, click the address bar, type `cmd` and press Enter.
3. Install the packages (once):
   ```
   npm install
   ```
4. Start it:
   ```
   npx expo start
   ```
   A QR code appears in the terminal.
5. On the iPhone, open the **Camera** app, point it at the QR code and tap the **Open in Expo Go** banner. On Android, scan it from inside Expo Go.

The bunny loads in a few seconds. Keep the terminal running while you use the app; closing it disconnects the phone.

### Different networks, or it won't connect

Run `npx expo start --tunnel` instead (Expo may ask to install a small helper the first time). This works across networks, including school or work Wi-Fi that blocks devices from seeing each other.

## What works in Expo Go

| Feature | Expo Go |
|---|---|
| 3D plush bunny, feeding, napping, pets, levels | Yes |
| Study timer, scary mode, carrots | Yes |
| Caught when you tap the screen or leave the app | Yes |
| Robot dog over Wi-Fi | Yes (iPhone asks to allow Local Network access the first time) |
| Vibration when caught | Yes |
| Study topics, quizzes, boat.dev + Context.dev | Yes |
| **Voice commands** | **No.** Expo Go doesn't include speech recognition, so the mic button is hidden. Everything voice can do also has a button. |

**Note:** in Expo Go, **shaking the phone opens Expo's developer menu**. Close it with the X.

## The bunny's computer

The study server's address and app token live in a `.env` file in this folder, which git ignores, so they never end up on GitHub. Copy `.env.example` to `.env` and fill in:

```
EXPO_PUBLIC_BUNNY_SERVER_URL=https://YOUR-PROJECT.vercel.app/api
EXPO_PUBLIC_BUNNY_TOKEN=YOUR_APP_TOKEN
```

Restart `npx expo start` after changing it. The Boat and Context.dev keys stay on Vercel. The server's code is in `bunny-vercel/` at the top of this repo.

The token is still compiled into the app, so someone who digs through an installed copy could find it. It only lets them use your study server (and your Boat and Context.dev credits), not see your keys. If that ever happens, change `APP_TOKEN` on Vercel, redeploy, and update `.env`.

## Changing the bunny or the game

The game lives in `web/`: `index.html` (game, timer, quiz), `bunny3d.js` (the 3D bunny) and `vendor/three-bundle.min.js` (Three.js). Expo Go can't load a folder of web files, so they're packed into one file, `assets/webapp.js`. After editing anything in `web/`, run:

```
npm run build-web
```

Expo reloads the app on the phone automatically.

| File | What it does |
|---|---|
| `App.js` | Shows the game in a WebView. Also keeps the screen awake, locks landscape, detects pick-ups and leaving the app, vibrates, and opens links in the browser. |
| `assets/webapp.js` | The packed game page (generated; don't edit by hand) |
| `tools/build-webapp.mjs` | Packs `web/` into `assets/webapp.js` |
| `web/` | The game's source files |
| `.env.example` | Template for the study server address and token (copy to `.env`) |

## If something goes wrong

| Problem | Fix |
|---|---|
| "Project is incompatible with this version of Expo Go" | Update Expo Go from the App Store. |
| The QR code opens but never loads | Use `npx expo start --tunnel`, or check the phone and computer are on the same Wi-Fi. |
| `npx` or `npm` isn't recognized | Install Node.js from nodejs.org, then open a new terminal. |
| Pink screen but no bunny | The 3D view needs a few seconds the first time. If it never appears, the timer and buttons still work; tell me what phone you have. |
| Want it as a real installed app later | Expo can make a "development build" (with voice commands) using `npx expo run:ios` (needs Xcode) or EAS Build in the cloud (needs an Apple developer account). |
