# Goal forecaster for Hevy

Set a training goal with a deadline ("50 push-ups by 13 Feb", "100 kg bench by summer").
The app reads your Hevy history and tells you:

- **where you are now** and how fast you've been improving,
- **whether you'll make it**: on track, stretch, unlikely or stalled, with a realistic date,
- **what to hit each week** until the deadline, with a simple progression for each week.

Save your goals and the home page shows this week's targets, what your last workout changed and which goals need a decision.

Built on the [Hevy API](https://developers.hevy.com) as a starting point for [Hevy Labs](https://www.hevyapp.com/labs/).

## Run it

Needs Node 20.6 or newer (22 recommended; `nvm use` picks it from .nvmrc). Runs TypeScript directly with tsx; `npm run typecheck` checks types.

```bash
npm install
npm run dev
```

It needs Hevy credentials to start: set up OAuth (below) or a personal API key, then open http://localhost:3000.
With neither configured, the server stops and says what to set.

### Connect real Hevy accounts (OAuth)

1. On [developers.hevy.com](https://developers.hevy.com) → **OAuth apps**, create an app with
   - scopes: `read-workout`, `read-exercise` and `read-body-measurement` (chosen when the app is created)
   - redirect URI: `http://localhost:3000/auth/callback` (and your public URL's `/auth/callback` once hosted)
2. Copy `.env.example` to `.env` and fill in `HEVY_CLIENT_ID`, `HEVY_CLIENT_SECRET` and `APP_URL`
   (`APP_URL` must match the redirect URI's base).
3. Restart `npm run dev`. Visitors see **Connect with Hevy**.

The app works for up to 10 Hevy accounts straight away; Hevy reviews it before it opens to everyone.
It only reads your workouts, exercises and body weight; nothing in your Hevy account is changed. Without `read-exercise`
the picker lists only what you've done; without `read-body-measurement` the app asks for your body weight when it needs it.

How it's wired: the browser only gets an HttpOnly session cookie. Access and refresh tokens stay on the server,
access tokens are refreshed a minute before they expire (each refresh token is single-use and comes back rotated),
and a login Hevy no longer accepts sends the user back to the connect screen. Sessions are in memory,
so restarting the server signs everyone out.

### Just you: personal API key

Instead of OAuth, set `HEVY_API_KEY` in `.env` to your personal key (developers.hevy.com → API key & webhooks,
needs Hevy Pro). It's only used when OAuth isn't configured.

### Production build

```bash
npm run build && npm start
```

When hosting: set `APP_URL=https://your-domain` (cookies are then marked `Secure`) and `HOST=0.0.0.0`.
By default the server listens on `127.0.0.1` only, so nothing on your network can reach the dev server.

### Tests

Forecast logic, the OAuth flow against a fake Hevy server (state check, code exchange, refresh-token rotation,
expired login, logout), and the request checks (host check, cross-site POSTs, error messages):

```bash
npm test
```

## Deploy

Runs as one always-on Node server (logins are kept in memory, so serverless hosts won't work). `render.yaml` sets it up on Render:

1. In Render, **New → Blueprint** and pick this repo.
2. Fill in `APP_URL` (e.g. `https://hevy-goal-forecaster.onrender.com`), `HEVY_CLIENT_ID` and `HEVY_CLIENT_SECRET`.
3. In the Hevy developer portal, add `<APP_URL>/auth/callback` as a redirect URI.

On the free plan the server sleeps after ~15 idle minutes: the next visit takes ~1 minute and everyone has to connect again.

## How the forecast works

1. **One number per session.** Most reps in a working set, or the best estimated 1-rep max
   (Epley: `kg × (1 + reps/30)`, sets over 12 reps ignored). Warm-up sets are ignored.
2. **Trend.** Best value per week; a straight line through the last 8 weeks gives a rate per week.
   Fewer than 3 weeks of data → a modest typical rate is used instead, labelled low confidence.
   Never logged → level and rate are estimated from a related exercise (below), until the first logged set.
3. **Projection.** Progress slows over time, so gains follow `rate × W / (1 + W/52)` (W in weeks):
   about ⅔ of the straight-line gain after 6 months, ½ after a year.
4. **Verdict.** Projection ≥ target → on track; covers ≥ 70% of the gap → stretch; otherwise unlikely.
   A flat or falling trend → stalled.
5. **Weekly targets.** From your level when you set the goal to the target, along the same curve. They stay put
   until you change the goal, and tick off once a set logged that week (Monday to Sunday) meets them.

## Related exercises

`data/exercise-relations.json` groups Hevy exercises into families of the same movement, with a
factor that converts a level in one to an estimate for another (see `src/features/forecast/estimate/relations.ts`).
It was written with AI once, reviewed by hand and committed; the app makes no AI calls.

For an exercise you've never logged, `estimate.ts` picks the logged relative that is most alike and has the most
recent data, and converts its level and weekly progress. Going between weights and reps needs your body weight:
it comes from your latest measurement in Hevy, or else the goal dialog asks for it and keeps it in the browser.

With nothing to convert from (a custom exercise, or nothing related logged), the dialog asks for your best right now.
The pace then comes from the closest exercise you've logged for the same muscle, or is a typical one.

To update it after Hevy adds exercises:

1. Sign in locally, save http://localhost:3000/api/exercises as `data/exercises.json` (git-ignored),
   then run `node --import tsx scripts/snapshot-library.ts data/exercises.json`.
2. Add the new exercises to `data/exercise-relations.json` (by hand or with an AI assistant, given the
   rules at the top of `relations.ts`), then review the numbers.
3. `npm test` checks every id, title and number, and spot-checks common pairs.

## Layout

```
server/                          layered: routes -> services -> integrations; services depend on the WorkoutProvider interface only
  index.ts                       entry point: reads .env, Vite middleware in dev or dist/ in production, listen()
  app.ts                         builds the request handler: creates services, runs middleware, picks the route
  context.ts                     config + the services every route gets
  http.ts                        Route type and response helpers (send, sendError, redirect)
  errors.ts                      every API error: code -> HTTP status + message
  middleware/security.ts         security headers, host check (key mode), cross-site POST check
  routes/auth.ts                 /auth/login, /auth/callback, /auth/logout
  routes/api.ts                  /api/status, /api/exercises, /api/history/:id
  services/provider.ts           WorkoutProvider + LoginProvider: what services need from a workout app, in our own types
  services/account.ts            who the data belongs to (signed in, personal key, signed out)
  services/login.ts              OAuth sign-in steps: single-use state, code -> tokens, fresh session; sign-out
  services/sessions.ts           cookie sessions (tokens stay server-side)
  services/userCache.ts          one value per user in memory: freshness, size cap, one load at a time
  services/workouts.ts           each user's workouts in memory; after the first fetch only asks for changes
  services/bodyweight.ts         the user's latest body weight, for estimates
  services/exercises.ts          every exercise you can pick: the library + custom ones, merged with your history
  integrations/hevy/auth.ts      Hevy OAuth (LoginProvider): consent URL, code -> tokens, refresh before they expire
  integrations/hevy/api.ts       Hevy API calls (personal key or OAuth token), error mapping, response cache
  integrations/hevy/provider.ts  WorkoutProvider for Hevy: endpoints, paging, Hevy shapes -> our types
  integrations/hevy/types.ts     shapes of Hevy's responses and the Hevy config

src/App.tsx            connect screen, or the signed-in app
src/pages/             SignedIn (goals, their progress, dialogs) shows one of HomePage, GoalsPage, GoalPage, SettingsPage
src/features/          one folder per feature, each split into model/ (plain logic), hooks/ (view model: state, loading, saving)
                       and components/ (view)
src/features/goals/    model/: goals (what a goal is), progress (questions across all goals), draftForecast (the forecast while a
                       goal is being set), suggestions (first goals to offer), exerciseSearch, chart (where everything is drawn)
src/features/forecast/ all model, pure and tested: forecast, level, history, trend, plan, suggest, metrics (per-measure rules), dates
src/features/forecast/estimate/  exercises never logged: the estimate, and the relations between exercises it uses
src/features/covers/   the picture on a goal: ours, picked by exercise, or the user's photo (kept in the browser)
src/features/account/  who is signed in, and the connect screen
src/components/        UI shared by all of it: navigation, panels, notices
src/components/ui/     shadcn/ui components, copied in with `npx shadcn add <name>`
src/hooks/             shared hooks: the current page, the theme, an element's width
src/lib/               shared helpers: api, routes (each page's address), copy (the words for notes, plans and errors), format, theme
src/assets/covers/     goal pictures, rendered for this app
src/styles.css         Tailwind and the theme: colours for light and dark
shared/api.ts          types for what the API sends; used by server and client
data/                  exercise-library.json (Hevy's templates), exercise-relations.json (related exercises)
scripts/               snapshot-library.ts: refresh data/exercise-library.json
test/                  node:test tests: forecast, plan, goals, progress, sessions, OAuth flow against a fake Hevy
```
