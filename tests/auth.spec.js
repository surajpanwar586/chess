import { test, expect } from "@playwright/test";

test.describe("Google Authentication", () => {
  test("Google sign-in button is visible", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("button", { name: "Sign in with Google" })
    ).toBeVisible();
  });

  test("Guest users can access the Play page", async ({ page }) => {
    await page.goto("/play");

    await expect(page.getByText("White to move")).toBeVisible();
  });

  test("Guest users can access Computer mode", async ({ page }) => {
    await page.goto("/play/computer");

    await expect(page.locator(".bot-card")).toHaveCount(8);
  });

  test("Google sign-in button is visible on mobile", async ({ page }) => {
    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    await page.goto("/");

    await expect(
      page.getByRole("button", { name: "Sign in with Google" })
    ).toBeVisible();
  });

  test("Logged-out state persists after refresh", async ({ page }) => {
    await page.goto("/");

    const loginButton = page.getByRole("button", {
      name: "Sign in with Google",
    });

    await expect(loginButton).toBeVisible();

    await page.reload();

    await expect(loginButton).toBeVisible();
  });
});
