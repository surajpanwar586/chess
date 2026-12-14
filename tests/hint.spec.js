import { test, expect } from "@playwright/test";

async function move(page, from, to) {
  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();
}

async function requestHint(page) {
  await page.getByRole("button", { name: /Hint/ }).click();

  await expect(
    page.locator(".hint-message")
  ).toContainText("Suggested move:", {
    timeout: 20000,
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/play");
});

test("Hint recommends a move for White", async ({ page }) => {
  await requestHint(page);

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();
});

test("Hint recommends a move for Black", async ({ page }) => {
  await move(page, "e2", "e4");

  await requestHint(page);

  await expect(
    page.getByText("Black to move", { exact: true })
  ).toBeVisible();
});

test("Hint highlights source and destination squares", async ({ page }) => {
  await requestHint(page);

  const message = await page.locator(".hint-message").innerText();

  const match = message.match(
    /\(([a-h][1-8])\s*→\s*([a-h][1-8])\)/
  );

  expect(match).not.toBeNull();

  const [, from, to] = match;

    for (const square of [from, to]) {
    await expect.poll(async () => {
      return page
        .locator(`[data-square="${square}"]`)
        .evaluate((element) => {
          const elements = [
            element,
            ...element.querySelectorAll("*"),
          ];

          return elements.some((item) =>
            getComputedStyle(item).boxShadow.includes(
              "rgb(34, 197, 94)"
            )
          );
        });
    }).toBe(true);
  }
});

test("Hint does not automatically make a move", async ({ page }) => {
  await requestHint(page);

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();
});

test("Hint disappears after a move", async ({ page }) => {
  await requestHint(page);

  await move(page, "e2", "e4");

  await expect(
    page.locator(".hint-message")
  ).toHaveCount(0);
});

test("Hint disappears after Undo", async ({ page }) => {
  await move(page, "e2", "e4");

  await requestHint(page);

  await page.getByRole("button", { name: /Undo/ }).click();

  await expect(
    page.locator(".hint-message")
  ).toHaveCount(0);
});

test("Hint disappears after Restart", async ({ page }) => {
  await requestHint(page);

  await page.getByRole("button", {
    name: "Restart",
    exact: true,
  }).click();

  await expect(
    page.locator(".hint-message")
  ).toHaveCount(0);
});

test("Hint is disabled during history review", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "e7", "e5");

  await page.keyboard.press("ArrowLeft");

  await expect(
    page.getByRole("button", { name: /Hint/ })
  ).toBeDisabled();

  await page.keyboard.press("ArrowRight");

  await expect(
    page.getByRole("button", { name: /Hint/ })
  ).toBeEnabled();
});

test("Hint is disabled during analysis mode", async ({ page }) => {
  await page.getByRole("button", {
    name: "Explore Position",
  }).click();

  await expect(
    page.getByRole("button", { name: /Hint/ })
  ).toBeDisabled();

  await page.getByRole("button", {
    name: "Return to Original Game",
  }).click();

  await expect(
    page.getByRole("button", { name: /Hint/ })
  ).toBeEnabled();
});

test("Hint remains functional after repeated requests", async ({ page }) => {
  await requestHint(page);

  await move(page, "e2", "e4");

  await requestHint(page);

  await move(page, "e7", "e5");

  await requestHint(page);

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();
});