module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./modules/**/*.{ts,tsx}"],
  theme: { extend: { colors: require("./modules/common/theme/colors.json") } },
  presets: [require("nativewind/preset")],
};
