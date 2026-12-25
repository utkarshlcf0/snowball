import tseslint from "typescript-eslint";

export default [
  { ignores: ["**/dist/**", "**/.expo/**", "apps/api/src/generated/prisma/**", "apps/mobile/android/**", "apps/mobile/ios/**"] },
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    languageOptions: { parser: tseslint.parser },
    plugins: { "@typescript-eslint": tseslint.plugin },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": ["error", {
        "ts-ignore": true,
        "ts-nocheck": true,
        "ts-expect-error": "allow-with-description",
        minimumDescriptionLength: 10,
      }],
    },
  },
];
