import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { build } from "vite";
import { startTestApi } from "../../../api/tests/web/index.mjs";

test("Loop Web with local Express and PostgreSQL", async t => {
  process.env.JWT_SECRET = randomUUID();
  process.env.GOOGLE_WEB_CLIENT_ID = "loop-test";
  process.env.NODE_ENV = "test";
  const dist = await mkdtemp(join(tmpdir(), "loop-web-test-"));
  t.after(() => rm(dist, { recursive: true, force: true }));
  await build({ build: { outDir: dist, emptyOutDir: false }, logLevel: "error" });
  const api = await startTestApi(t, dist);
  const executablePath = process.env.CHROMIUM_PATH ||
    ["/usr/bin/chromium", "/usr/bin/google-chrome", "/usr/bin/brave-browser"].find(existsSync);
  const browser = await chromium.launch({ executablePath, chromiumSandbox: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const button = name => page.getByRole("button", { name, exact: true });
    const navigate = name => page.getByRole("link", { name, exact: true }).click();
    const dialog = page.getByRole("dialog").last();
    const today = page.locator('[aria-current="date"]');
    const close = () => page.keyboard.press("Escape");
    const { title, practiceUrl, id } = api.problem;
    let account = 0;
    await page.route("https://accounts.google.com/gsi/client", async route => {
      const token = await api.credential(account);
      await route.fulfill({
        contentType: "application/javascript",
        body: `window.google = { accounts: { id: {
          initialize(options) { this.callback = options.callback },
          renderButton(target) {
            const button = document.createElement("button");
            button.textContent = "Continue with Google";
            button.onclick = () => this.callback({credential: ${JSON.stringify(token)}});
            target.append(button);
          }
        } } }`,
      });
    });

    async function logout() {
      await button("Open profile").click();
      await button("Sign out").click();
      await button("Continue with Google").waitFor();
      assert.equal((await page.context().cookies()).some(c => c.name === "loop_refresh"), false);
    }
    const health = await page.request.get(api.url + "/health");
    assert.deepEqual(await health.json(), { status: "ok" });
    for (const path of ["/api/v1/missing", "/assets/missing.js", "/.env"]) {
      assert.equal((await page.request.get(api.url + path)).status(), 404);
    }
    assert.equal((await page.request.get(api.url + "/api/v1/dashboard")).status(), 401);
    const home = await page.goto(api.url);
    assert.equal(home.status(), 200);
    assert.equal(home.headers()["cache-control"], "no-cache");
    const bundleUrl = await page.locator('script[src^="/assets/"]').getAttribute("src");
    const bundle = await page.request.get(api.url + bundleUrl);
    assert.equal(bundle.status(), 200);
    assert.match(bundle.headers()["cache-control"], /immutable/);
    t.diagnostic("Static files, cache headers, health and protected API routes passed");
    await button("Continue with Google").click();
    await today.waitFor();
    const cookie = (await page.context().cookies()).find(c => c.name === "loop_refresh");
    assert(cookie?.httpOnly && cookie.sameSite === "Lax" && cookie.path === "/api/v1/auth");
    assert.equal(await page.locator('[aria-label="Daily activity"] button').count(), 365);
    await today.click();
    await dialog.getByText("No problems solved").waitFor();
    await dialog.getByText("No problems revised").waitFor();
    await close();
    t.diagnostic("Sign-in, HttpOnly session, empty dashboard and date modal passed");

    await navigate("Problems");
    await page.getByRole("button", { expanded: false }).first().click();
    await page.getByRole("group", { name: "Difficulty" }).getByText("Easy").click();
    await page.keyboard.press("/");
    await page.keyboard.insertText(title);
    await page.getByText(title, { exact: true }).filter({ visible: true }).first().click();
    assert.equal(await dialog.getByRole("link").getAttribute("href"), practiceUrl);
    await button("Star " + title).click();
    await page.getByRole("button", { name: "Star " + title, pressed: true }).waitFor();
    await button("Log solve").click();
    assert(await dialog.getByRole("button", { name: /^Save/ }).isDisabled());
    await button("Cancel").click();
    const before = await api.accountState(account);
    assert.equal(before._count.starredProblems, 1);
    assert.equal(before.attempts.length, 0);
    t.diagnostic("Topic filters, search, practice URL, star, required ratings and cancellation passed");

    // Drop the first response after Postgres commits, then let startup replay the saved UUID.
    const submissions = [];
    await page.route("**/problems/" + id + "/attempts", async route => {
      submissions.push(route.request().postDataJSON());
      if (submissions.length !== 1) return route.continue();
      const result = await route.fetch();
      assert.equal(result.status(), 201);
      await route.abort();
    });
    await button("Log solve").click();
    await dialog.getByText("None", { exact: true }).first().click();
    await dialog.getByText("Minor", { exact: true }).click();
    await dialog.locator("textarea").fill("  Iterative solution  ");
    await page.keyboard.press("Control+Enter");
    await button("Retry save").waitFor();
    assert.equal((await api.accountState(account)).attempts.length, 1);
    const replay = page.waitForResponse(r => r.url().endsWith("/attempts") && r.status() === 200);
    await page.reload();
    await replay;
    await page.waitForFunction(() => !Object.keys(localStorage).some(key => key.startsWith("loop:attempt:")));
    assert.equal(submissions.length, 2);
    assert.deepEqual(submissions[0], submissions[1]);
    const restored = (await page.context().cookies()).find(c => c.name === "loop_refresh");
    assert(restored?.value && restored.value !== cookie.value);
    assert.equal((await api.accountState(account)).attempts.length, 1);
    t.diagnostic("Lost response, reload, session rotation and duplicate-safe replay passed");

    await page.setViewportSize({ width: 390, height: 820 });
    await button("Starred").click();
    await page.getByRole("button", { expanded: false }).first().click();
    await button("Log revision for " + title).click();
    await dialog.getByText("Hint", { exact: true }).click();
    await dialog.getByText("None", { exact: true }).last().click();
    // Advance only this isolated server's clock beyond the 15-minute access lifetime.
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 16 * 60_000 });
    try {
      const expired = page.waitForResponse(r => r.url().endsWith("/attempts") && r.status() === 401);
      const refreshed = page.waitForResponse(r => r.url().endsWith("/auth/refresh") && r.status() === 200);
      const created = page.waitForResponse(r => r.url().endsWith("/attempts") && r.status() === 201);
      await Promise.all([expired, refreshed, created, dialog.getByRole("button", { name: /^Save/ }).click()]);
    } finally {
      t.mock.timers.reset();
    }
    assert.equal(submissions.length, 4);
    assert.deepEqual(submissions[2], submissions[3]);
    t.diagnostic("Expired access token, automatic cookie refresh and revision replay passed at 390px");
    await page.getByText(title, { exact: true }).filter({ visible: true }).first().click();
    await dialog.getByText("Solved · 1 revision", { exact: true }).waitFor();
    await close();
    const after = await api.accountState(account);
    assert.deepEqual(after.attempts.map(a => [a.problemId, a.assistance, a.hiccups, a.notes]), [
      [id, "NONE", "MINOR", "Iterative solution"], [id, "HINT", "NONE", null],
    ]);
    assert.notEqual(submissions[0].id, submissions[2].id);
    await button("Star " + title).click();
    await page.getByText(/No starred problems yet/).waitFor();
    assert.equal((await api.accountState(account))._count.starredProblems, 0);

    await navigate("Home");
    await page.locator('[aria-current="date"][aria-label$="1 solved · 1 revised"]').waitFor();
    assert.equal(await page.getByText("Problems solved", { exact: true }).locator("..").locator("b").innerText(), "1");
    assert.equal(await page.getByText(title, { exact: true }).filter({ visible: true }).count(), 2);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await today.click();
    await dialog.getByText("Solved (1)", { exact: true }).waitFor();
    await dialog.getByText("Revised (1)", { exact: true }).waitFor();
    await dialog.getByText(title, { exact: true }).first().click();
    await dialog.getByText("Attempt history (2)").waitFor();
    await dialog.getByText("Iterative solution").waitFor();
    await close();
    await close();
    t.diagnostic("Revision, notes, unstar, dashboard refresh, day activity and history passed");

    account = 1;
    await logout();
    assert.equal((await api.accountState(0))._count.sessions, 0);
    await button("Continue with Google").click();
    await page.locator('[aria-current="date"][aria-label$="0 solved · 0 revised"]').waitFor();
    assert.equal(await page.getByText(title, { exact: true }).count(), 0);
    assert.equal((await api.accountState(account)).attempts.length, 0);
    await logout();
    assert.deepEqual(errors, []);
    t.diagnostic("Logout, session revocation and second-account isolation passed");
  } finally {
    await browser.close();
  }
});
