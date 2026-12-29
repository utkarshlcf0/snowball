import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import express from "express";
import { OAuth2Client } from "google-auth-library";
import { exportSPKI, generateKeyPair, SignJWT } from "jose";
import { prisma } from "../../src/modules/common/database/index.ts";
import { authRouter } from "../../src/modules/auth/routes/index.ts";
import { dashboardRouter } from "../../src/modules/dashboard/routes/index.ts";
import { problemsRouter } from "../../src/modules/problems/routes/index.ts";
import { topicsRouter } from "../../src/modules/topics/routes/index.ts";

export async function startTestApi(t, dist) {
  const db = new URL(process.env.DATABASE_URL);
  assert(["127.0.0.1", "localhost", "[::1]"].includes(db.hostname) && !db.searchParams.has("host"),
    "Web tests require a local PostgreSQL database");

  const subjects = [randomUUID(), randomUUID()];
  const testUsers = { googleId: { in: subjects } };
  const server = express()
    .use("/api/v1", authRouter, dashboardRouter, topicsRouter, problemsRouter)
    .use(express.static(dist))
    .listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    try {
      await prisma.$transaction([
        prisma.attempt.deleteMany({ where: { user: testUsers } }),
        prisma.user.deleteMany({ where: testUsers }),
      ]);
      assert.equal(await prisma.user.count({ where: testUsers }), 0);
      t.diagnostic("Removed both test identities and their dependent data");
    } finally {
      await prisma.$disconnect();
    }
  });
  await once(server, "listening");

  // Only the identity provider is simulated. The normal verifier still checks every ID token.
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const pem = await exportSPKI(publicKey);
  t.mock.method(OAuth2Client.prototype, "getFederatedSignonCertsAsync", async () => ({
    certs: { test: pem },
  }));
  async function credential(account) {
    const sub = subjects[account];
    return new SignJWT({ name: "Loop Tester", email: sub + "@example.com", email_verified: true })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer("https://accounts.google.com")
      .setAudience(process.env.GOOGLE_WEB_CLIENT_ID)
      .setSubject(sub).setIssuedAt().setExpirationTime("10m").sign(privateKey);
  }

  const problem = await prisma.problem.findFirstOrThrow({
    where: { practiceUrl: { startsWith: "https://" }, topics: { some: {} } },
    select: { title: true, id: true, practiceUrl: true },
    orderBy: { id: "asc" },
  });
  function accountState(account) {
    return prisma.user.findUniqueOrThrow({
      where: { googleId: subjects[account] },
      select: {
        attempts: { orderBy: { attemptedAt: "asc" } },
        _count: { select: { sessions: true, starredProblems: true } },
      },
    });
  }

  return { url: "http://127.0.0.1:" + server.address().port, credential, problem, accountState };
}
