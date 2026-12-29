# Loop

**Solve. Revisit. Master.**

Loop keeps the internal project name `snowball` for the repository, packages, database, URL schemes and EAS project.

The API supports health checks, Google sign-in, session refresh and logout. Loop Dev supports Google sign-in, restores saved sessions on startup and opens Home after sign-in. The Problems tab lists collapsed topics in sheet order. Use All, Unsolved, Solved or Starred to narrow the list. Expanding a topic closes the previous one and shows the first 10 matching problems. Filter by difficulty or tap Show more to reveal the next batch. Lists stay cached across collapses and tab switches until sign-out or app restart. Pull down to refresh progress, tap a heatmap day to see solves and revisions, or tap the avatar to sign out. Tap a recent attempt or a problem row to see the practice link, progress and newest-first history. Back returns to your previous screen. See [SPEC.md](SPEC.md).

### Stars and logging

Tap the star on a problem to add or remove it independently of completion. Log an attempt with the plus button in a topic or the bottom button in problem details. Select both assistance and hiccups. Notes are optional. Cancel leaves progress unchanged.

Loop stores a pending attempt on the device before sending it. If the connection drops, retry from Home or reopen Loop with the same account. A retry uses the original attempt ID. A rejected attempt can be discarded locally from Home. This does not delete saved history.

## Ubuntu setup

From the repository root, use nvm to install the Node version in `.nvmrc`. Install pnpm once for that Node version.

```sh
nvm install
npm install -g pnpm@10.28.2
```

If Docker and Compose are missing on Ubuntu 24.04, install them once.

```sh
sudo apt update
sudo apt install docker.io docker-compose-v2
```

Run setup as your normal user.

```sh
bash setup.sh
```

With Node 24 as your nvm default, run `pnpm dev` from the repository root to start the API watcher and Expo together. Scan the QR code with Loop Dev. Press Ctrl+C to stop both servers. Use `pnpm dev:mobile` or `pnpm dev:api` to run just one. If you switch Node versions, run `nvm use` from the root to switch back.

Setup generates an ignored local database password once, installs dependencies from the root lockfile, generates Prisma Client, checks types and validates Expo versions. Keep .env with the database volume since changing the file alone does not change an existing PostgreSQL password.

Setup starts PostgreSQL automatically if your user has access to Docker. Otherwise run these from the root.

```sh
sudo docker compose up -d --wait
pnpm check:db
```

PostgreSQL 17 listens on loopback port 5433. The connection check uses Prisma. To apply committed migrations locally, run `pnpm --filter @snowball/api exec prisma migrate dev` from the root. To stop PostgreSQL while preserving data, use `docker compose stop` with sudo if required.

## API

```sh
pnpm dev:api
```

Visit http://127.0.0.1:3000/health on the laptop. Expect `{"status":"ok"}`. The API defaults to loopback. Leave `DEV_WIFI_HOST` unset when using ADB. Setting it to the laptop’s Wi-Fi address also exposes the API over plain HTTP on the LAN.

### Wireless Android development

Install Android platform tools and enable Wireless debugging on your phone. Run these commands from the repository root with the phone and laptop on the same trusted network. Use the pairing popup address for the first command and the main Wireless debugging address for the second. Enter the pairing code only at the terminal prompt.

```sh
.tools/platform-tools/adb pair PHONE_IP:PAIRING_PORT
.tools/platform-tools/adb connect PHONE_IP:CONNECTION_PORT
.tools/platform-tools/adb reverse tcp:3000 tcp:3000
```

If platform tools are on your PATH, use `adb` instead. Repeat the connection and forwarding steps after disconnecting. Start `pnpm dev` and open Loop Dev. Metro serves the bundle over Wi-Fi. Sign-in uses the forwarded API at `http://127.0.0.1:3000`. Expo Go cannot run native Google sign-in.

### Loop Web development

Use the API configuration below. Add both `http://localhost` and `http://localhost:5173` to the development Web OAuth client's authorized JavaScript origins. Start the API with `pnpm dev:api` and run `pnpm dev:web` in another terminal. Open `http://localhost:5173`. Vite proxies `/api/v1` to the API on port 3000 while preserving the browser host for origin validation.

During development Vite reads the public client ID from `apps/api/.env.local`. Supply `GOOGLE_WEB_CLIENT_ID` in the build environment for `pnpm --filter @snowball/web build`. Never expose the API signing key or database credentials to the client.

Browser auth requests include `X-Loop-Client: web` and must come from the same origin. Express sets a 30-day HttpOnly refresh cookie scoped to `/api/v1/auth` with SameSite=Lax and Secure in production. The browser keeps the access token in memory. Reloading rotates the cookie and fetches the user profile. Logout revokes the session and expires the cookie. Mobile clients continue using the JSON tokens described below.

### Railway deployment

Use the repository root as the service root. Build with `pnpm --filter @snowball/api build` and start with `node apps/api/dist/index.js`. Keep the health check at `/health`. The API build also produces `apps/web/dist`. With `NODE_ENV=production`, Express serves Loop at `/` and the API at `/api/v1` on the same host. Home and Problems use hash navigation.

Set `GOOGLE_WEB_CLIENT_ID` for both build and runtime. Add the exact public HTTPS origin (scheme and hostname only) to that production Web client's authorized JavaScript origins in Google Cloud. Keep `DATABASE_URL` and `JWT_SECRET` server-side. After a deployment, verify the homepage, `/health`, Google sign-in, session restoration after a reload and sign-out.

### Web end-to-end test

Run `pnpm --filter @snowball/web test:e2e` with a migrated, seeded local PostgreSQL database. The test uses Chromium, Chrome or Brave. Set `CHROMIUM_PATH` if the browser is outside the standard Linux paths.

The suite builds the web app in a temporary directory and starts an isolated Express server on loopback. It simulates the Google identity provider with a temporary signing key. The browser uses real Loop endpoints and cookies. The test checks saved attempts, retries, dashboard counts, logout and account isolation, then deletes its two temporary accounts and their activity.

### Google sign-in

In the ignored `apps/api/.env.local`, set `GOOGLE_WEB_CLIENT_ID` to the development Web OAuth client ID and `JWT_SECRET` to a random signing key. Generate a new development key with `openssl rand -hex 32` on first setup. Restart the API after changes.

Start PostgreSQL and apply migrations before testing sign-in. Any Google account with a verified email can sign in with a Google ID token issued for this client. Send `{"idToken":"..."}` to `POST /api/v1/auth/google`. A successful response includes the user profile, a 15-minute access JWT and a 30-day refresh token.

Send `{"refreshToken":"..."}` to `POST /api/v1/auth/refresh` to receive a new `accessToken` and `refreshToken`. The API replaces the session’s stored hash and resets expiry to 30 days. Missing or malformed input returns 400. Unknown, expired or previously used tokens return 401. Share one in-flight refresh across mobile requests. If the server commits the rotation and the response is lost, the user must sign in again.

Send `{"refreshToken":"..."}` to `POST /api/v1/auth/logout` with the latest refresh token. Wait for any in-flight refresh first. Logout deletes the matching session and returns 204 even if it was already absent. Missing, blank or non-string tokens return 400. Other sessions remain active. Clear both tokens on the device after logout. Issued access JWTs remain valid until expiry.

Send `GET /api/v1/me` with `Authorization: Bearer <accessToken>` to read the current profile (`id`, `email`, `name`, `avatarUrl`). The middleware verifies the JWT and reads the Loop user ID from `sub`. Missing or invalid credentials and unknown accounts return 401.

On startup Loop Dev reads the saved refresh token, rotates it, saves the replacement in SecureStore and fetches the profile. A missing token or a 401 from refresh returns to Google sign-in. Connection and server failures show Retry. If wireless ADB disconnects, reconnect and forward port 3000 again before tapping Retry.

Tap the Home avatar, then **Sign out** to revoke this session and clear the saved token. If the API is unavailable, reconnect and tap **Retry sign out**. Other devices remain signed in.

Run `pnpm --filter @snowball/mobile test:session` to test restoration and logout with mocked storage and HTTP responses.

Run `pnpm --filter @snowball/api test:auth` against the migrated local database. The test uses temporary signing keys and removes its test accounts afterward.

## Dashboard

Send `GET /api/v1/dashboard` with `Authorization: Bearer <accessToken>`. It returns overall and per-difficulty progress, today’s solves and revisions, current and best streaks, five recent attempts, ordered topic progress and active dates in the rolling 365-day window. Local dates use Asia/Kolkata. Each recent attempt has a `problemId` for opening details.

Send `GET /api/v1/dashboard/activity?date=YYYY-MM-DD` with the same authorization header to list that day’s `solved` and `revisions` attempts in Asia/Kolkata. Each row includes the attempt ID, problem ID and title. Each list is newest first and can be empty. Tap a row to open the problem. Use **+ N more** to expand longer lists.

Run `pnpm --filter @snowball/api test:dashboard` after seeding the local catalog. The test creates and removes two temporary users and their attempts.

## Topic summaries

Send `GET /api/v1/topics` with `Authorization: Bearer <accessToken>`. The `topics` array contains `id`, `name`, `solved`, `total` and `starred` for each topic in sheet order. Subtract `solved` from `total` for the unsolved count. A shared problem contributes once to each linked topic. Stars include unsolved problems.

With the same authorization header, `GET /api/v1/topics/:id/problems` returns a `problems` array in topic order. Each item has `id`, `title`, `difficulty`, `attemptCount`, `solved` and `starred`. Attempts and stars belong to the signed-in user and apply across topics. Invalid IDs return 400 and missing topics return 404.

With the same header, `GET /api/v1/problems/search?q=cache` searches titles case-insensitively. Each distinct result includes its first topic in sheet order and the signed-in user’s attempt count. Tap the search icon in Problems to search across all topics after a 300 ms pause. Selecting a match opens problem details. Back returns to the topic list with your filters and scroll position preserved.

Run `pnpm --filter @snowball/api test:topics` against the seeded local catalog.

With the same authorization header, `GET /api/v1/problems/:id` returns the title, difficulty, nullable practice URL, solved and starred flags, attempt and revision counts, and the signed-in user’s full history. Attempts are newest first with UTC timestamps and chronological attempt numbers starting at 1. Invalid IDs return 400 and missing problems return 404.

- `PUT /api/v1/problems/:id/star` and `DELETE /api/v1/problems/:id/star` return the requested starred state. Repeating either operation is safe.
- `POST /api/v1/problems/:id/attempts` accepts a UUID in `id`, `assistance` (NONE, HINT or SOLUTION), `hiccups` (NONE, MINOR or MAJOR) and optional string `notes`. It returns the ID with 201 for creation, 200 for an identical retry or 409 for a conflicting ID.

Run `pnpm --filter @snowball/mobile test:pending` and `pnpm --filter @snowball/mobile test:session` for local persistence and session retry checks. Run `pnpm --filter @snowball/api test:problems` against the seeded catalog.

## Android

Loop uses Expo SDK 58. Install a new development APK after upgrading from SDK 55. Restarting Metro alone cannot update the native runtime.

Use one EAS project with two Android profiles. The development profile installs Loop Dev (`com.utkarshsinha.snowball.dev`). The production profile builds a standalone Loop APK (`com.utkarshsinha.snowball`). Both can be installed on one phone.

The production profile sets `APP_VARIANT=production`. Expo stops before bundling if either of these public settings is missing or invalid.

- Set `EXPO_PUBLIC_API_URL` to the HTTPS base URL without a trailing slash. The app adds `/api/v1`.
- Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to the production Web OAuth client ID matching the API's `GOOGLE_WEB_CLIENT_ID`. The Loop Dev ID is rejected.

Run `pnpm --filter @snowball/mobile test:config` to test the checks locally. Development and unprofiled local exports do not require production values.

From `apps/mobile`, use `pnpm dlx eas-cli login` and `pnpm dlx eas-cli whoami` to verify the account before linking the project. Both profiles should share the same EAS project ID. Running `pnpm dlx eas-cli build --platform android --profile development` uploads the project to Expo and uses build quota. Install the resulting APK on the phone.

For daily development, connect the laptop and phone to the same Wi-Fi. Run `pnpm dev:mobile` from the repository root and open the Metro QR code with the Loop development client. The previous `pnpm dev:mobile:client` command remains an alias. Rebuild the APK when native dependencies or native configuration change.

Use Loop Dev for Google Sign-In. For compatible screens only, run `pnpm dev:mobile:go` and scan the QR code with [Expo Go for SDK 58](https://expo.dev/go?device=true&platform=android&sdkVersion=58).

## Verification

Before the first Android development build, check that native autolinking finds Google Sign-In, SecureStore and Crypto. In `apps/mobile`, run `pnpm exec expo-modules-autolinking react-native-config --platform android` for React Native modules and `pnpm exec expo-modules-autolinking resolve --platform android` for Expo modules.

Google Cloud setup is separate. Register the Android package with the SHA-1 fingerprint of the certificate that signs the development APK. Use a Web OAuth client ID for the backend audience. Keep signing keys and server secrets out of the mobile app.

Run `pnpm check` for ESLint and strict TypeScript checks across all three workspaces. Run `pnpm check:expo` and `pnpm check:db` to verify Expo dependencies and database connectivity.

Run `pnpm build` to build the API, web app and Android bundle. Use `pnpm --filter @snowball/api build` for the combined Railway build or `pnpm --filter @snowball/mobile build` for Android alone. Both EAS profiles run the mobile checks after dependency installation. Direct `expo export` bypasses the workspace checks.

Explicit `any`, `@ts-ignore` and `@ts-nocheck` fail the checks. Use `@ts-expect-error` only with an explanation of at least 10 characters. Remove it once the next line compiles without it.

## Spreadsheet import preview

From the repository root, run `python3 import_preview.py --from-reviewed` to rebuild the December 20 catalog with separate tree traversals from the original, checksum-verified `snowball-preview.json`. Without that flag, the script reads `~/Documents/sde-tracker/striver_a2z_tracker.ods` and expects the same December 20 snapshot. Both modes write a local, Git-ignored `snowball-preview-trees.json` containing personal notes. It needs only Python's standard library. It never connects to PostgreSQL.

The preview checks the December 20 catalog and totals against the mapping in SPEC.md. Review any validation failure before using an older preview. The first sheet row in each group supplies the problem ID. Topic positions follow first appearances. The two extra Trapping Rainwater links go at the ends of their topics.

Review `summary`, `problems`, `problemTopics` and `attempts`. The `sourceRows` array preserves the original fields, including links that point to unrelated exercises. Each attempt records its original row and event. Attempt numbers are for review only. Dates are local calendar dates in Asia/Kolkata, with no invented times. The preview stops if the same problem has multiple attempts on one date.

## Local database seed

After reviewing the preview and signing in, use the Loop user ID returned by `GET /api/v1/me`. Run `pnpm --filter @snowball/api db:seed <user-uuid>` from the repository root with the migrated local database running.

The seed accepts only the revised December 20 preview checksum. For the original 31-row Binary Trees topic, it checks the order before moving existing links, renaming the three recursive traversal problems and adding six new problems. Existing attempts keep their IDs. It inserts missing records in one transaction and rolls back on conflicting data. Rerunning with the same owner verifies the import without duplicating attempts. Historical timestamps use midnight in Asia/Kolkata plus a millisecond offset for sheet order. These offsets are synthetic.
