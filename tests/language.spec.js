import { test, expect } from "@playwright/test";

const toggle = page => page.locator(".language-button");

test("Desktop menus and pages switch together, including after reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await toggle(page).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.locator(".sidebar .menu-link")).toHaveText([
    /होम/, /खेलें/, /पहेलियाँ/, /सीखें/, /देखें/, /समुदाय/, /प्रोफ़ाइल/,
  ]);
  await expect(page.locator(".home-play-card.computer")).toContainText("कंप्यूटर से खेलें");
  await page.reload();
  await expect(page.locator("h1")).toContainText("फिर से स्वागत है");
  await page.locator(".home-play-card.computer").click();
  await expect(page.locator(".start-computer-button")).toHaveText("खेल शुरू करें");
  await toggle(page).click();
  await expect(page.locator(".start-computer-button")).toHaveText("Start Game");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("Changing language during play preserves moves and orientation", async ({ page }) => {
  await page.goto("/play");
  const move = async (from, to) => {
    for (const id of [from, to]) await page.locator('[data-square="' + id + '"]').click();
  };
  await page.getByTitle("Flip board").click();
  await move("f2", "f3");
  await expect(page.locator(".game-status")).toContainText("Black to move");
  await toggle(page).click();
  await expect(page.locator(".game-status")).toContainText("काले की चाल");
  await expect(page.locator(".history-move").first()).toHaveText("f3");
  await page.reload();
  await expect(page.locator(".game-status")).toContainText("काले की चाल");
  expect(await page.evaluate(() => localStorage.getItem("chess-orientation"))).toBe("black");
  await move("e7", "e5");
  await expect(page.locator(".game-status")).toContainText("सफ़ेद की चाल");
  await move("g2", "g4");
  await expect(page.locator(".game-status")).toContainText("काले की चाल");
  await move("d8", "h4");
  await expect(page.getByRole("dialog")).toContainText("काला जीता!");
  await page.getByText("खेल की समीक्षा", { exact: true }).click();
  await toggle(page).click();
  await expect(page.locator(".history-move")).toHaveCount(4);
});

test("Hindi phone navigation fits and opens all seven screens", async ({ browser }) => {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
  await page.goto("/");
  await toggle(page).tap();
  const titles = ["फिर से स्वागत है", "शतरंज खेलें", "शतरंज की पहेलियाँ", "शतरंज सीखें",
    "लाइव खेल देखें", "शतरंज समुदाय", "प्रोफ़ाइल"];
  for (const [index, title] of titles.entries()) {
    await page.locator(".mobile-link").nth(index).tap();
    await expect(page.locator("h1").first()).toContainText(title);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    if (index === 1) {
      const square = await page.locator('[data-square="h1"]').boundingBox();
      expect(square.y + square.height).toBeLessThanOrEqual((await page.locator(".mobile-nav").boundingBox()).y);
    }
  }
  await page.close();
});

test("Language still switches when browser storage is blocked", async ({page}) => {
  await page.addInitScript(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "chess-language") throw new Error("Blocked");
      return save.call(this, key, value);
    };
  });
  await page.goto("/");
  await toggle(page).click();
  await expect(page.locator("h1")).toContainText("फिर से स्वागत है");
});

test("Hindi rules, privacy and support keep the same destinations", async ({ page }) => {
  await page.goto("/terms");
  await toggle(page).click();
  const article = page.locator("article");
  await article.getByText("निष्पक्ष खेल के नियम").click();
  await expect(article).toContainText("अपनी चाल खुद चुनें");
  await article.getByText("सहायता टीम को भेजें").click();
  await expect(article).toContainText("पासवर्ड या साइन इन कोड कभी न भेजें");
  await page.locator(".support-links a[href='/privacy']").click();
  await article.getByText("खाता हटाने का अनुरोध कर सकते हैं").click();
  await expect(article).toContainText("आपका खाता सक्रिय रहेगा");
  await expect(article.locator("form")).toHaveCount(0);
  await toggle(page).click();
  await expect(article).toContainText("Your account stays active");
});
