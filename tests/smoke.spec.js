import { test, expect } from "@playwright/test";

test("Home page loads without browser errors", async ({ page }) => {
  const errors = [];

  page.on("pageerror", (error) => {
    errors.push(error.message);
  });

  await page.goto("/");

  await expect(
    page.getByText("Chess Dashboard", { exact: true })
  ).toBeVisible();

  expect(errors).toEqual([]);
});

test("Local chess game loads", async ({ page }) => {
  await page.goto("/play");

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();

  await expect(
    page.getByRole("button", { name: /Hint/ })
  ).toBeEnabled();
});

test("Eight computer opponents are available", async ({ page }) => {
  await page.goto("/play/computer");

  await expect(page.locator(".bot-card")).toHaveCount(8);

  await expect(
    page.getByRole("button", { name: "Start Game" })
  ).toBeVisible();
});
