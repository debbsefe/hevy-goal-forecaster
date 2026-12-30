# CLAUDE.md

Goal forecaster for Hevy: set a training goal with a deadline; the user's Hevy history says whether it's realistic, with weekly checkpoints. React + Vite client, Node server, TypeScript throughout. Built for Hevy Labs.

## Commands

Node 22 (`nvm use`, from `.nvmrc`). Node 20.0 can't run tsx.

```bash
npm run dev        # server + Vite middleware on http://localhost:3000
npm test           # node:test, against a fake Hevy (no network)
npm run typecheck  # tsc, no emit
npm run build      # vite build -> dist/
```

Before calling work done: typecheck clean, tests pass, build works. Say plainly what wasn't checked (e.g. not tried with a real Hevy account).

## Workflow

- One branch per GitHub issue, named after it (`5-full-exercise-list`). Never commit on `main`.
- Make the changes on the branch and stop: no commit, push or PR until the user has reviewed them and says so.
- PR body says `Closes #<n>` so merging closes the issue.
- Commit and PR attribution lines as the session instructs.

## Architecture

- **Server layers:** `routes/` → `services/` → `integrations/hevy/`. Each layer calls only the one below. Routes only read the request and send the answer. Services depend on the `WorkoutProvider` interface (`services/provider.ts`, our own types), never on Hevy URLs or response shapes; `integrations/hevy/provider.ts` implements it. `app.ts` wires them; `context.ts` is what routes get.
- **Per-user caching** goes through `services/userCache.ts`; don't write another cache.
- **Shared types** in `shared/api.ts` for everything the API sends; client and server both import them.
- **Errors:** every API error is a code in `server/errors.ts` (status, message, reauth). Throw `AppError(code)`; details go to the log only.
- **No database.** Sessions, workouts and the exercise library live in memory, so: one server instance, and a restart logs everyone out (accepted). Saved goals live in the browser.
- **Few Hevy calls.** Hevy allows 1,000 requests per 5 minutes per IP. Workouts sync once, then only changes (`/v1/workouts/events`); the exercise library is cached for hours. Don't add per-request Hevy calls.
- **Client code sits by feature** in `src/features/` (goals, forecast, covers, account): each feature is split the MVVM way (below). `src/components`, `src/hooks` and `src/lib` hold only what features share. Other folders import the forecast through its `index.ts`.
- **MVVM in each feature:** `model/` is plain TypeScript, no React (what a goal is, rules, calculations). `hooks/` is the view model: state, loading and saving, and what the user can do. `components/` is the view: it draws what it's given and passes on clicks; only state about the screen itself (focus, scroll, an open list) may stay there. Imports go one way: components → hooks → model. The forecast has no screen of its own, so that whole folder is model.
- **File names:** a component's file is named like the component (`GoalDialog.tsx`); everything else starts lowercase (`goals.ts`, `useForecast.ts`). `src/components/ui` keeps shadcn's own names (`toggle-group.tsx`).
- **Forecast is plain code** (`src/features/forecast/`): pure functions that return numbers and codes. Anything that differs per measure goes in `metrics.ts`, not in `if (metric === …)` checks. No AI calls at runtime; AI may only help generate reviewed, committed data (e.g. the exercise relatedness table).
- **Wording** lives in `src/lib/copy.ts` (forecast notes, plans, errors); the provider name in `shared/provider.ts`.
- **UI** is Tailwind plus shadcn/ui components in `src/components/ui` (add with `npx shadcn add <name>`; only those files use the `@/` alias). Colours are variables in `src/styles.css`, for light and dark. New and changed goals open in a dialog, not a page; removing one asks first.
- **Goal pictures** are our own renders in `src/assets/covers` (ids in `src/features/covers/model/covers.ts`), or a photo the user uploads, shrunk and kept in the browser with the goal. Don't link to images on other sites.
- **Saved goals keep their weekly plan** from the day they were set (`createdAt`, `baseline`); changing a goal starts a new one.
- **Never-logged exercises** get an estimate from a related one (`forecast/estimate/estimate.ts`). It's saved with the goal, and the first logged set that counts replaces it (`settleStart`); weekly targets then rise from the next week (`planFrom`). Body weight for it comes from Hevy (`services/bodyweight.ts`, needs `read-body-measurement`), or the user types it. A level can be below zero reps (strength missing for the first one): show levels with `shownLevel`. With nothing to convert from (custom exercises, or nothing related logged), the dialog asks for "your best right now" (`typed` on the estimate); exercises for the same muscle (`estimate/muscles.ts`) then lend only their pace, never a level.
- **Secrets** stay in `.env` (git-ignored) or the host's dashboard. Never print or commit them.

## Deploy

Render free plan via `render.yaml` (one always-on Node service). Serverless hosts don't work because state is in memory.

## Style

- README stays conventional (setup, layout, deploy). No security write-ups in it.
- Replies to the user: key point first, short, a few bullets at most.
