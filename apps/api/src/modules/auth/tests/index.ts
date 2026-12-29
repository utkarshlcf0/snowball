import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import type { GoogleSignInResponse, RefreshResponse } from "@snowball/shared";
import express from "express";
import { OAuth2Client } from "google-auth-library";
import { exportSPKI, generateKeyPair, jwtVerify, SignJWT } from "jose";
import { prisma } from "../../common/database/index.js";
import { authRouter } from "../routes/index.js";

test("Google sign-in verifies credentials and separates accounts", async (t) => {
  const audience = "test-client";
  process.env.GOOGLE_WEB_CLIENT_ID = audience;
  process.env.JWT_SECRET = randomUUID();
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const pem = await exportSPKI(publicKey);
  t.mock.method(OAuth2Client.prototype, "getFederatedSignonCertsAsync", async () => ({
    certs: { test: pem },
  }));

  const ids = [randomUUID(), randomUUID()];
  const server = express().use("/api/v1", authRouter).listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    await prisma.user.deleteMany({ where: { googleId: { in: ids } } });
    await prisma.$disconnect();
  });
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api/v1/auth/google`;
  function post(idToken?: string) {
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
  }
  function token(sub: string, aud = audience, verified = true) {
    return new SignJWT({ email: sub + "@example.com", email_verified: verified })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer("https://accounts.google.com")
      .setAudience(aud).setSubject(sub).setIssuedAt().setExpirationTime("1h")
      .sign(privateKey);
  }

  assert.equal((await post()).status, 400);
  assert.equal((await post("invalid")).status, 401);
  assert.equal((await post(await token(ids[0], "wrong"))).status, 401);
  assert.equal((await post(await token(ids[0], audience, false))).status, 401);
  assert.equal(await prisma.user.count({ where: { googleId: { in: ids } } }), 0);

  async function login(id: string): Promise<GoogleSignInResponse> {
    const response = await post(await token(id));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    return response.json();
  }
  const first = await login(ids[0]);
  const repeat = await login(ids[0]);
  const other = await login(ids[1]);
  assert.equal(first.user.id, repeat.user.id);
  assert.notEqual(first.user.id, other.user.id);
  assert.notEqual(first.refreshToken, repeat.refreshToken);
  const { payload } = await jwtVerify(first.accessToken, new TextEncoder().encode(process.env.JWT_SECRET));
  assert.equal(payload.sub, first.user.id);
  assert.equal(payload.exp! - payload.iat!, 900);
  const session = await prisma.session.findUniqueOrThrow({
    where: { refreshTokenHash: createHash("sha256").update(first.refreshToken).digest("hex") },
  });
  assert.equal(session.userId, first.user.id);
  assert.ok(Math.abs(session.expiresAt.getTime() - Date.now() - 30 * 86400000) < 10000);

  function me(authorization?: string) {
    return fetch(new URL("../me", url), {
      headers: authorization ? { Authorization: authorization } : {},
    });
  }

  await t.test("me returns only the verified account's profile", async () => {
    for (const account of [first, other]) {
      const response = await me("Bearer " + account.accessToken);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), account.user);
    }
  });

  await t.test("me rejects missing, malformed, expired and incorrectly signed credentials", async () => {
    const key = new TextEncoder().encode(process.env.JWT_SECRET);
    const jwt = () => new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(first.user.id);
    const expired = await jwt().setExpirationTime(1).sign(key);
    const wrongKey = await jwt().setExpirationTime("15m").sign(new TextEncoder().encode(randomUUID()));
    const noExpiry = await jwt().sign(key);
    const unknown = await jwt().setSubject(randomUUID()).setExpirationTime("15m").sign(key);
    assert.equal((await me()).status, 401);
    assert.equal((await me("Basic " + first.accessToken)).status, 401);
    for (const invalid of ["bad", first.refreshToken, expired, wrongKey, noExpiry, unknown]) {
      assert.equal((await me("Bearer " + invalid)).status, 401);
    }
  });

  function postToken(path: "refresh" | "logout", refreshToken?: string) {
    return fetch(new URL(path, url), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  }
  const refresh = (token?: string) => postToken("refresh", token);

  await t.test("refresh rotates one session exactly once under contention", async () => {
    assert.equal((await refresh()).status, 400);
    assert.equal((await refresh("unknown")).status, 401);
    const where = { id: session.id };
    await prisma.session.update({ where, data: { expiresAt: new Date(Date.now() + 60000) } });
    const results = await Promise.all([refresh(first.refreshToken), refresh(first.refreshToken)]);
    assert.deepEqual(results.map(result => result.status).sort(), [200, 401]);
    const success = results.find(result => result.ok);
    assert.ok(success);
    assert.equal(success.headers.get("cache-control"), "no-store");
    const tokens: RefreshResponse = await success.json();
    assert.equal((await me("Bearer " + tokens.accessToken)).status, 200);
    assert.notEqual(tokens.refreshToken, first.refreshToken);
    assert.notEqual(tokens.accessToken, first.accessToken);
    const { payload } = await jwtVerify(tokens.accessToken, new TextEncoder().encode(process.env.JWT_SECRET));
    assert.equal(payload.sub, first.user.id);
    assert.equal(payload.exp! - payload.iat!, 900);
    const rotated = await prisma.session.findUniqueOrThrow({ where });
    assert.equal(rotated.refreshTokenHash, createHash("sha256").update(tokens.refreshToken).digest("hex"));
    assert.ok(Math.abs(rotated.expiresAt.getTime() - Date.now() - 30 * 86400000) < 10000);
    assert.equal(await prisma.session.count({ where: { userId: first.user.id } }), 2);
    assert.equal((await refresh(first.refreshToken)).status, 401);
    await prisma.session.update({ where, data: { expiresAt: new Date(0) } });
    assert.equal((await refresh(tokens.refreshToken)).status, 401);
    assert.equal((await refresh(repeat.refreshToken)).status, 200);
  });

  await t.test("logout is idempotent and revokes only the supplied session", async () => {
    const current = await login(ids[0]);
    const secondDevice = await login(ids[0]);
    assert.equal((await postToken("logout")).status, 400);
    assert.equal((await postToken("logout", "   ")).status, 400);
    assert.equal((await postToken("logout", "unknown")).status, 204);

    const response = await postToken("logout", current.refreshToken);
    assert.equal(response.status, 204);
    assert.equal(await response.text(), "");
    assert.equal((await postToken("logout", current.refreshToken)).status, 204);
    assert.equal((await refresh(current.refreshToken)).status, 401);
    assert.equal((await refresh(secondDevice.refreshToken)).status, 200);
    assert.equal((await refresh(other.refreshToken)).status, 200);
  });

  await t.test("web cookies are same-origin, rotate once and never enter JSON", async () => {
    function web(path: string, cookie = "", body = {}, origin = new URL(url).origin) {
      return fetch(new URL(path, url), {
        method: "POST",
        headers: { Origin: origin, Cookie: cookie, "X-Loop-Client": "web", "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }

    const credentials = { idToken: await token(ids[0]) };
    assert.equal((await web("google", "", credentials, "https://foreign.example")).status, 403);
    const login = await web("google", "", credentials);
    assert.equal(login.status, 200);
    const browserSession = await login.json();
    assert.equal(browserSession.user.id, first.user.id);
    assert.equal(browserSession.refreshToken, undefined);
    const setCookie = login.headers.get("set-cookie")!;
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(setCookie, /Max-Age=2592000/);
    assert.match(setCookie, /Path=\/api\/v1\/auth/);
    const cookie = setCookie.split(";")[0];
    assert.equal((await web("refresh", "", { refreshToken: cookie.split("=")[1] })).status, 401);
    assert.equal((await web("logout", cookie, {}, "https://foreign.example")).status, 403);
    const refreshed = await web("refresh", "other=a; " + cookie);
    assert.equal(refreshed.status, 200);
    const result = await refreshed.json();
    assert.equal(result.refreshToken, undefined);
    assert.equal((await me("Bearer " + result.accessToken)).status, 200);
    const rotated = refreshed.headers.get("set-cookie")!.split(";")[0];
    assert.notEqual(cookie, rotated);
    assert.equal((await web("refresh", cookie)).status, 401);
    const logout = await web("logout", rotated);
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get("set-cookie")!, /Expires=Thu, 01 Jan 1970/);
    assert.equal((await web("refresh", rotated)).status, 401);
  });
});
