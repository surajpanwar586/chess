import { openSetting } from "./fixtures/settingsPicker";
import { test, expect } from "@playwright/test";

function pieceButton(page, name) {
  return page
    .locator(".piece-theme-option")
    .filter({ has: page.getByText(name, { exact: true }) });
}

async function move(page, from, to) {
  const source = page.locator(`[data-square="${from}"] img`);
  const destination = page.locator(`[data-square="${to}"] img`);
  await expect(source).toBeVisible();
  const piece = await source.getAttribute("src");
  expect(piece).toBeTruthy();

  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();

  await expect(destination, `Expected ${from} to ${to} to finish`).toHaveAttribute("src", piece);
  await expect(source).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/play");
  await openSetting(page);
});

test("All six board themes are available", async ({ page }) => {
  await openSetting(page, "Board Theme");
  const themes = [
    "Classic Green",
    "Classic Brown",
    "Ocean Blue",
    "Midnight",
    "Gold",
    "Grey",
  ];

  for (const theme of themes) {
    await expect(
      page.getByRole("button", { name: theme, exact: true })
    ).toBeVisible();
  }
});

test("All six piece designs are available", async ({ page }) => {
  await openSetting(page, "Piece Design");
  const themes = [
    "Classic",
    "Chessnut",
    "Merida",
    "Fantasy",
    "Spatial",
    "Celtic",
  ];

  await expect(
    page.locator(".piece-theme-option")
  ).toHaveCount(6);

  for (const theme of themes) {
    await expect(
      pieceButton(page, theme)
    ).toBeVisible();
  }
});

test("Board theme can be changed", async ({ page }) => {
  await openSetting(page, "Board Theme");
  await page.getByRole("button", {
    name: "Ocean Blue",
    exact: true,
  }).click();

  await expect.poll(async () => {
    return page.evaluate(() =>
      localStorage.getItem("chess-theme")
    );
  }).toBe("blue");
});

test("Piece design changes correctly", async ({ page }) => {
  await openSetting(page, "Piece Design");
  await pieceButton(page, "Merida").click();

  await expect(
    pieceButton(page, "Merida")
  ).toHaveAttribute("aria-pressed", "true");

  await expect(
    page.locator('[data-square="e2"] img')
  ).toHaveAttribute("src", /\/pieces\/merida\/wP\.svg$/);
});

test("Board and piece settings survive page reload", async ({ page }) => {
  await openSetting(page, "Board Theme");
  await page.getByRole("button", {
    name: "Ocean Blue",
    exact: true,
  }).click();

  await openSetting(page, "Piece Design");
  await pieceButton(page, "Merida").click();

  await expect.poll(async () => {
    return page.evaluate(() =>
      localStorage.getItem("chess-piece-theme")
    );
  }).toBe("merida");

  await expect.poll(async () => {
    return page.evaluate(() =>
      localStorage.getItem("chess-theme")
    );
  }).toBe("blue");

  await page.reload();
  await openSetting(page);

  await expect(
    page.locator('[data-square="e2"] img')
  ).toHaveAttribute("src", /\/pieces\/merida\/wP\.svg$/);

  await expect(
    pieceButton(page, "Merida")
  ).toHaveAttribute("aria-pressed", "true");

  await expect(
    page.locator(".theme-option.active")
  ).toHaveText("Ocean Blue");
});

test("Board orientation can be flipped", async ({ page }) => {
  const before = await page
    .locator('[data-square="a1"]')
    .boundingBox();

  await page.getByRole("button", {
    name: "Flip board",
    exact: true,
  }).click();

  await expect.poll(async () => {
    const after = await page
      .locator('[data-square="a1"]')
      .boundingBox();

    return after.y < before.y;
  }).toBe(true);
});

test("Sound can be disabled and enabled", async ({ page }) => {
  const soundCheckbox = page.getByRole("checkbox", {
    name: "Sound effects",
  });

  await expect(soundCheckbox).toBeChecked();

  await page.getByTitle("Mute sound", {
    exact: true,
  }).click();

  await expect(soundCheckbox).not.toBeChecked();

  await expect(
    page.getByTitle("Enable sound", { exact: true })
  ).toHaveAttribute("aria-pressed", "false");

  await page.getByTitle("Enable sound", {
    exact: true,
  }).click();

  await expect(soundCheckbox).toBeChecked();

  await expect(
    page.getByTitle("Mute sound", { exact: true })
  ).toHaveAttribute("aria-pressed", "true");
});

test("Captured pieces follow selected piece design", async ({ page }) => {
  await openSetting(page, "Piece Design");
  await pieceButton(page, "Merida").click();

  await expect(pieceButton(page, "Merida")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-square="e2"] img')).toHaveAttribute(
    "src", /\/pieces\/merida\/wP\.svg$/
  );

  await move(page, "e2", "e4");
  await move(page, "d7", "d5");
  await move(page, "e4", "d5");

  await expect(
    page.locator(".captured-piece-image")
  ).toHaveAttribute("src", /\/pieces\/merida\/bP\.svg$/);
});
