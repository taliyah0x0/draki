# Bunny Focus server on Vercel

One Vercel function that runs the bunny's study computer: it turns on a boat.dev cloud computer, which reads up on your topic with Context.dev and writes the break quiz. It also passes Context.dev requests through so your keys stay off the phone.

```
bunny-vercel/
├── api/index.mjs        the function (study agent embedded inside)
├── vercel.json          sends every /api/... path to that function, allows 60 s per request
├── package.json         no dependencies
└── agent/study-agent.mjs  readable copy of the agent that runs on the Boat computer (not deployed as a function)
```

## Option A: from your Git repo (dashboard)

1. Put the `bunny-vercel` folder in your repo, wherever you like (for example `server/bunny-vercel`).
2. Vercel → **Add New… → Project** → import the repo.
3. In **Configure Project**:
   - **Root Directory:** click **Edit** and pick the `bunny-vercel` folder (for example `server/bunny-vercel`). This is the folder that contains `vercel.json`.
   - **Framework Preset:** Other
   - **Build Command / Output Directory / Install Command:** leave empty
4. Open **Environment Variables** (on the same screen, or later in **Settings → Environment Variables**) and add:

   | Name | Value | Required |
   |---|---|---|
   | `BOAT_API_KEY` | your Boat key (`boat api-key create bunny --preset ci`) | yes |
   | `APP_TOKEN` | a long random password you make up | yes |
   | `CONTEXT_DEV_API_KEY` | your Context.dev key | recommended |
   | `ALLOWED_ORIGIN` | leave empty for now | no |

5. **Deploy.**

If you add or change environment variables after deploying, **redeploy**: Vercel only applies them to new deployments.

## Option B: from the Vercel CLI

```
cd bunny-vercel
vercel link            # create or pick the project; the root is this folder
vercel env add BOAT_API_KEY
vercel env add APP_TOKEN
vercel env add CONTEXT_DEV_API_KEY
vercel --prod
```

## Connect the app

In Bunny Focus, tap the **gear → Bunny's computer**:

- **Server address:** `https://YOUR-PROJECT.vercel.app/api` (use your project's production domain and keep the `/api` at the end)
- **App token:** the same value as `APP_TOKEN`

Tap **Test connection**; it should say "Connected! The bunny has a computer."

Leave **Phone-only mode → API key** empty when using the server. If you want phone-only requests to go through the server too, put the same `https://YOUR-PROJECT.vercel.app/api` in **Phone-only mode → Proxy address**.

## Check it from a browser or terminal

```
curl -H "X-Bunny-Token: YOUR_APP_TOKEN" https://YOUR-PROJECT.vercel.app/api/health
```

The reply `{"ok":true,"boat":true,"contextDev":true}` means both keys are set.

## Locking it to your app (optional)

Set `ALLOWED_ORIGIN` to the app addresses you use, separated by commas:

| App version | Address |
|---|---|
| Expo Go | `https://bunnyfocus.app` |
| Xcode app | `capacitor://localhost` |
| Web version | the site where you host it, e.g. `https://bunny-focus.netlify.app` |

For example: `https://bunnyfocus.app, capacitor://localhost`.

## Notes

- Use the **production domain** (`your-project.vercel.app` or your own domain). The long per-deployment URLs can be behind Vercel's Deployment Protection login, which the app can't get past.
- Each request finishes within a few seconds to a minute, and the Boat computer does the slow work. The phone checks progress every few seconds.
- The Context.dev key is passed to the Boat computer inside its start command, so it appears in that computer's command history on your Boat account until the computer is deleted after the job.
