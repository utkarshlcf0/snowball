import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import appConfig, { validateProductionConfig } from "../../app.config.ts";

const config = JSON.parse(readFileSync(new URL("../../app.json", import.meta.url))).expo;
const profiles = JSON.parse(readFileSync(new URL("../../eas.json", import.meta.url))).build;
const api = "https://api.example.com";
const client = "1234567890-example.apps.googleusercontent.com";

function resolve(profile, apiUrl = "", googleId = "", build = true) {
  const original = process.env;
  try {
    process.env = {
      ...original,
      ...profiles[profile].env,
      EXPO_PUBLIC_API_URL: apiUrl,
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: googleId,
    };
    if (build) validateProductionConfig();
    return appConfig({ config });
  } finally {
    process.env = original;
  }
}

test("credentials can resolve the production package before the API is provisioned", () => {
  const release = resolve("production", "", "", false);
  assert.equal(release.android.package, "com.utkarshsinha.snowball");
  assert.equal(release.extra.eas.projectId, config.extra.eas.projectId);
});

test("reports both missing production settings together", () => {
  assert.throws(() => resolve("production"), /EXPO_PUBLIC_API_URL.*EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/s);
});

test("rejects missing or invalid production API URLs", () => {
  for (const value of ["", " ", "http://api.example.com", "https://", api + "/", api + "?debug=1"]) {
    assert.throws(() => resolve("production", value, client), /EXPO_PUBLIC_API_URL/);
  }
});

test("rejects missing, malformed and development OAuth client IDs", () => {
  for (const value of ["", " ", "invalid", resolve("development").extra.googleWebClientId]) {
    assert.throws(() => resolve("production", api, value), /EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/);
  }
});

test("production config supplies the Web client ID and preserves the EAS project", () => {
  const release = resolve("production", api, client);
  assert.equal(release.extra.googleWebClientId, client);
  assert.equal(release.extra.eas.projectId, config.extra.eas.projectId);
  assert.equal(release.android.package, "com.utkarshsinha.snowball");
});

test("Loop Dev works without production settings and ignores release credentials", () => {
  const dev = resolve("development");
  assert.equal(dev.android.package, "com.utkarshsinha.snowball.dev");
  assert.ok(dev.extra.googleWebClientId);
  assert.deepEqual(resolve("development", api, client), dev);
});
