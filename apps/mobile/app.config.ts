import type { ConfigContext } from "expo/config";

export default function appConfig({ config }: ConfigContext) {
  if (process.env.APP_VARIANT !== "development") return config;

  return {
    ...config,
    name: "Snowball Dev",
    scheme: "snowball-dev",
    extra: {
      ...config.extra,
      googleWebClientId: "985727908233-n8priigpbkk3u9agme5ot0i3elg3het9.apps.googleusercontent.com",
    },
    android: { ...config.android, package: "com.utkarshsinha.snowball.dev" },
  };
}
