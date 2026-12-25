const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

// EAS reads app.config.ts for signing credentials before the API exists.
if (process.env.APP_VARIANT === "production") {
  require("./app.config.ts").validateProductionConfig();
}

module.exports = withNativeWind(getDefaultConfig(__dirname), { input: "./global.css" });
