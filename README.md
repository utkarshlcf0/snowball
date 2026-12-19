# Snowball

This is the development scaffold. The API health check and mobile startup screen run independently. The personal tracker, authentication and seed are future steps. See [SPEC.md](SPEC.md).

## Ubuntu setup

Use a regular terminal in the repository root with Node and npm available. If Docker and Compose are missing on Ubuntu 24.04, install them once.

```sh
sudo apt update
sudo apt install docker.io docker-compose-v2
```

Run setup as your normal user.

```sh
bash setup.sh
export PATH="$PWD/.tools/node_modules/.bin:$PATH"
```

Repeat the export in each new shell from the repository root. Setup installs local Node 24 and pnpm, generates an ignored local database password once, installs workspace dependencies, checks types and validates Expo versions. Keep the generated root pnpm-lock.yaml. Keep .env with the database volume since changing the file alone does not change an existing PostgreSQL password.

Setup starts PostgreSQL automatically if your user has access to Docker. Otherwise run these from the root.

```sh
sudo docker compose up -d --wait
pnpm check:db
```

PostgreSQL 17 listens on loopback port 5433. The connection check uses pg directly before Prisma has a schema. To stop PostgreSQL while preserving data, use `docker compose stop` with sudo if required.

## API

```sh
pnpm dev:api
```

Visit http://127.0.0.1:3000/health on the laptop. Expect `{"status":"ok"}`. The server is loopback-only until phone integration.

## Android

Use one EAS project with two Android profiles. The development profile installs Snowball Dev (`com.utkarshsinha.snowball.dev`). The production profile builds a standalone Snowball APK (`com.utkarshsinha.snowball`). Both can be installed on one phone.

From `apps/mobile`, use `pnpm dlx eas-cli login` and `pnpm dlx eas-cli whoami` to verify the account before linking the project. Both profiles should share the same EAS project ID. Running `pnpm dlx eas-cli build --platform android --profile development` uploads the project to Expo and uses build quota. Install the resulting APK on the phone.

For daily development, connect the laptop and phone to the same Wi-Fi. Run `pnpm dev:mobile` from the repository root and open the Metro QR code with the Snowball development client. The previous `pnpm dev:mobile:client` command remains an alias. Rebuild the APK when native dependencies or native configuration change.

For compatible screens before native Google Sign-In is added, run `pnpm dev:mobile:go` and scan the QR code with [Expo Go for SDK 55](https://expo.dev/go?device=true&platform=android&sdkVersion=55).

## Verification

Before the first Android development build, check that native autolinking finds Google Sign-In, SecureStore and Crypto. In `apps/mobile`, run `pnpm exec expo-modules-autolinking react-native-config --platform android` for React Native modules and `pnpm exec expo-modules-autolinking resolve --platform android` for Expo modules.

Google Cloud setup is separate. Register the Android package with the SHA-1 fingerprint of the certificate that signs the development APK. Use a Web OAuth client ID for the backend audience. Keep signing keys and server secrets out of the mobile app.

Run `pnpm typecheck`, `pnpm check:expo` and `pnpm check:db` after installation. For a local Android bundle check run `pnpm --filter @snowball/mobile exec expo export --platform android`.
