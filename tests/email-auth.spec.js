import { test, expect } from "@playwright/test";

// Toggle the feature only in the test browser. Never contact a real auth server.
async function setup(page, enabled, responses = [200]) {
  const sent = [];
  await page.route("**/src/components/EmailSignIn.jsx*", async route => {
    const source = await (await route.fetch()).text();
    const body = source.replaceAll("import.meta.env.VITE_EMAIL_SIGN_IN", JSON.stringify(String(enabled)));
    await route.fulfill({ contentType: "application/javascript", body });
  });
  await page.route("**/auth/v1/otp*", async route => {
    const request = route.request();
    sent.push({ body: request.postDataJSON(), url: new URL(request.url()) });
    const status = responses.shift() ?? 429;
    await route.fulfill({ status, json: status === 200 ? {} : { message: "Mock provider failure" } });
  });
  return sent;
}

test("Google remains available when email delivery is disabled", async ({ page }) => {
  await setup(page, false);
  for (const path of ["/profile", "/play/online"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".auth-login-button")).toBeVisible();
    await expect(page.locator(".email-login")).toHaveCount(0);
  }
});

test("Email registration validates the address and uses the site root for its return", async ({ page }) => {
  const sent = await setup(page, true);
  await page.goto("/profile?next=https://example.invalid/");
  const field = page.getByLabel("Email address");
  const button = page.locator(".email-login button");
  await field.fill("invalid");
  await button.click();
  expect(sent).toHaveLength(0);
  await field.fill("chess-player@example.invalid");
  await button.click();
  await expect(page.locator(".email-login [role=status]")).toContainText("Check your inbox");
  await expect(button).toBeDisabled();
  expect(sent).toHaveLength(1);
  expect(sent[0].body).toMatchObject({ email: "chess-player@example.invalid", create_user: true });
  expect(sent[0].url.searchParams.get("redirect_to")).toBe(new URL(page.url()).origin + "/");
});

test("Hindi phone layout allows retry after failure and handles rate limits", async ({ page }) => {
  const sent = await setup(page, true, [400, 429]);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/play/online");
  await page.locator(".language-button").click();
  await page.getByLabel("ईमेल पता").fill("chess-player@example.invalid");
  const button = page.locator(".email-login button");
  await button.click();
  await expect(page.locator(".email-login [role=alert]")).toContainText("लिंक नहीं भेज सके");
  await button.click();
  await expect(page.locator(".email-login [role=alert]")).toContainText("बहुत सारे अनुरोध");
  await expect(button).toBeDisabled();
  expect(sent).toHaveLength(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("Email link establishes a session, clears the fragment and survives reload", async ({ page }) => {
  const user = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "player@example.invalid", role: "authenticated",
    app_metadata: { provider: "email" }, user_metadata: {},
  };
  await page.route(url => url.protocol === "https:" || url.pathname.startsWith("/auth/v1/") ||
    url.pathname.startsWith("/rest/v1/"), route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/auth/v1/user") return route.fulfill({ json: user });
    if (path === "/auth/v1/logout") return route.fulfill({ status: 204 });
    if (path.startsWith("/rest/v1/")) return route.fulfill({ json: [] });
    return route.abort();
  });
  await page.routeWebSocket(/^wss?:.*\/realtime\//, () => {});
  await page.goto("/#access_token=test-only&refresh_token=test-refresh&expires_in=3600&token_type=bearer&type=magiclink");
  await expect(page.locator(".auth-name")).toHaveText(user.email);
  await expect(page).toHaveURL(url => url.pathname === "/" && !url.hash && !url.search);
  await page.reload();
  await expect(page.locator(".auth-name")).toHaveText(user.email);
  await page.locator(".auth-logout-button").click();
  await expect(page.locator(".auth-login-button")).toBeVisible();
});

test("Expired email links offer a safe retry without displaying provider text", async ({ page }) => {
  await setup(page, true);
  await page.goto("/#error=access_denied&error_code=otp_expired&error_description=private-detail");
  await expect(page.getByRole("alert")).toContainText("no longer valid");
  await expect(page.locator("body")).not.toContainText("private-detail");
  await page.getByRole("link", { name: "Sign in again" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByText("no longer valid")).toHaveCount(0);
});
