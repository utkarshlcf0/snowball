import type { ConfigContext } from "expo/config";

const developmentClientId = "985727908233-n8priigpbkk3u9agme5ot0i3elg3het9.apps.googleusercontent.com";

export function validateProductionConfig() {
  if (process.env.APP_VARIANT !== "production") return;
  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "";
  const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";
  const errors: string[] = [];

  const url = URL.parse(apiUrl);
  if (!url || !apiUrl.startsWith("https://") || url.username || url.password ||
      apiUrl.endsWith("/") || /[\s?#\\]/.test(apiUrl)) {
    errors.push("EXPO_PUBLIC_API_URL must be an HTTPS base URL without credentials, query, fragment or trailing slash.");
  }
  if (!/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(googleWebClientId) ||
      googleWebClientId === developmentClientId) {
    errors.push("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID must be the production Google Web OAuth client ID.");
  }
  if (errors.length) throw new Error(["Invalid Loop production configuration", ...errors].join("\n"));
}

export default function appConfig({ config }: ConfigContext) {
  if (process.env.APP_VARIANT === "production") {
    const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    return { ...config, extra: { ...config.extra, googleWebClientId } };
  }

  if (process.env.APP_VARIANT !== "development") return config;

  return {
    ...config,
    name: "Loop Dev",
    scheme: "snowball-dev",
    extra: {
      ...config.extra,
      googleWebClientId: developmentClientId,
    },
    android: { ...config.android, package: "com.utkarshsinha.snowball.dev" },
  };
}
