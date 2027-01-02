import { test, expect } from "@playwright/test";

const userId = "11111111-1111-4111-8111-111111111111";

async function simulatePlayer(page, fail = false) {
  let ticket = null;
  const calls = [];
  await page.route("**/src/utils/supabase.js*", async route => {
    const source = await (await route.fetch()).text();
    await route.fulfill({ contentType: "application/javascript", body: source.replace(
      /const supabaseUrl = [^;]+;/, 'const supabaseUrl = "http://127.0.0.1:59998";'
    ) });
  });
  await page.addInitScript(id => {
    localStorage.setItem("sb-127-auth-token", JSON.stringify({
      user: { id, user_metadata: {}, email: "player@example.invalid" },
      access_token: "fake", refresh_token: "fake", expires_at: 4102444800,
    }));
  }, userId);
  await page.route("http://127.0.0.1:59998/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/manage_support_request")) {
      const body = route.request().postDataJSON();
      calls.push(body);
      if (fail) {
        fail = false;
        return route.fulfill({ status: 403, json: { message: "Denied" } });
      }
      ticket = body.p_withdraw ? null : { id: "test-id", message: body.p_message, reply: null };
      return route.fulfill({ body: JSON.stringify(ticket), contentType: "application/json" });
    }
    await route.fulfill({ json: url.pathname.endsWith("/support_requests") && ticket ? [ticket] : [] });
  });
  return calls;
}

for (const width of [360, 1440]) {
  test("Public rules and support at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Rules and support" });
    for (const title of ["Fair play", "Privacy", "Terms", "Contact", "Delete My Account"]) {
      await nav.getByText(title, { exact: true }).click();
      await expect(page.locator("article h1")).toHaveText(title);
      await expect(page.locator("article form")).toHaveCount(0);
      if (title === "Contact") {
        const link = page.locator('article a[href^="mailto:"]');
        await expect(link).toContainText("@");
        await expect(link).toHaveAttribute("href", "mailto:" + await link.textContent());
      }
      if (title === "Delete My Account") {
        await expect(page.getByRole("link", { name: "Email support" })).toHaveAttribute("href", "/contact");
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await expect(page.locator("article").getByRole("link", { name: "Sign in", exact: true }))
      .toHaveAttribute("href", "/profile");
  });
}

test("Request requires confirmation, persists and can be withdrawn", async ({ page }) => {
  const calls = await simulatePlayer(page);
  await page.goto("/delete-account");
  const send = page.getByRole("button", { name: "Request account deletion" });
  await page.getByLabel("Type DELETE").fill("delete");
  await expect(send).toBeDisabled();
  expect(calls).toHaveLength(0);
  await page.getByLabel("Type DELETE").fill("DELETE");
  await send.click();
  await expect(page.getByText("Deletion request pending")).toBeVisible();
  expect(calls[0]).toEqual({ p_user: userId, p_kind: "deletion", p_message: "DELETE", p_withdraw: null });
  await page.reload();
  await page.getByText("Withdraw request").click();
  await expect(send).toBeDisabled();
  expect(calls[1].p_withdraw).toBe("test-id");
});

test("Support keeps unsent text on failure and retries", async ({ page }) => {
  const calls = await simulatePlayer(page, true);
  await page.goto("/contact");
  const field = page.getByLabel("Message to support");
  await field.fill("  ");
  const send = page.getByRole("button", { name: "Send message" });
  await expect(send).toBeDisabled();
  await field.fill("Check game");
  await send.click();
  await expect(page.locator("article [role=alert]")).toBeVisible();
  await page.getByText("Check again").click();
  await expect(field).toHaveValue("Check game");
  await send.click();
  await expect(page.getByText("Message sent")).toBeVisible();
  expect(calls[1].p_kind).toBe("support");
});
