import { test, expect } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});

async function move(page, from, to) {
  await page.locator(`[data-square="${from}"]`).tap();
  await page.locator(`[data-square="${to}"]`).tap();
}

async function checkNoOverflow(page) {
  await expect.poll(async () => {
    return page.evaluate(() => {
      return (
        document.documentElement.scrollWidth <=
        window.innerWidth + 1
      );
    });
  }).toBe(true);
}

test("Mobile navigation replaces desktop sidebar", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.locator(".sidebar")
  ).toBeHidden();

  await expect(
    page.locator(".mobile-nav")
  ).toBeVisible();

  await expect(
    page.locator(".mobile-link")
  ).toHaveCount(7);
});

test("All seven mobile navigation links work", async ({ page }) => {
  await page.goto("/");

  const routes = [
    ["/play", "Play Chess"],
    ["/puzzles", "Chess Puzzles"],
    ["/learn", "Learn Chess"],
    ["/watch", "Watch live games"],
    ["/community", "Chess Community"],
    ["/profile", "Profile"],
    ["/", "Welcome back, Champion."],
  ];

  for (const [path, heading] of routes) {
    const link = page.locator(
      `.mobile-link[href="${path}"]`
    );

    await link.tap();

    await expect(page).toHaveURL(
      `http://127.0.0.1:5173${path}`
    );

    await expect(
      page.getByRole("heading", {
        name: heading,
        exact: true,
        level: 1,
      })
    ).toBeVisible();

    await expect(link).toHaveClass(/\bactive\b/);

    await expect(
      page.locator(".mobile-link.active")
    ).toHaveCount(1);
  }
});

test("Mobile navigation stays at bottom while scrolling", async ({ page }) => {
  await page.goto("/play");

  const nav = page.locator(".mobile-nav");

  await expect(nav).toHaveCSS("position", "fixed");

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });

  const box = await nav.boundingBox();
  const viewport = page.viewportSize();

  expect(
    Math.abs(box.y + box.height - viewport.height)
  ).toBeLessThanOrEqual(2);
});

test("Home page cards stack vertically on mobile", async ({ page }) => {
  await page.goto("/");

  const online = await page
    .locator(".home-play-card.online")
    .boundingBox();

  const computer = await page
    .locator(".home-play-card.computer")
    .boundingBox();

  expect(computer.y).toBeGreaterThanOrEqual(
    online.y + online.height - 1
  );

  await checkNoOverflow(page);
});

test("Mobile chessboard contains all 64 squares", async ({ page }) => {
  await page.goto("/play");

  await expect(
    page.locator("[data-square]")
  ).toHaveCount(64);

  await expect(
    page.locator(".chess-board-container")
  ).toBeVisible();

  await checkNoOverflow(page);
});

test("Chess moves work using mobile touch controls", async ({ page }) => {
  await page.goto("/play");

  await move(page, "e2", "e4");

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move");

  await move(page, "e7", "e5");

  await expect(
    page.locator(".game-status")
  ).toContainText("White to move");
});

test("Undo works on mobile", async ({ page }) => {
  await page.goto("/play");

  await move(page, "e2", "e4");

  await page.getByRole("button", {
    name: /Undo/,
  }).tap();

  await expect(
    page.locator(".game-status")
  ).toContainText("White to move");

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();

  await expect(
    page.locator('[data-square="e2"] img')
  ).toHaveAttribute("src", /\/wP\.svg$/);
});

test("Stockfish Hint works on mobile", async ({ page }) => {
  await page.goto("/play");

  await page.getByRole("button", {
    name: /Hint/,
  }).tap();

  await expect(
    page.locator(".hint-message")
  ).toContainText("Suggested move:", {
    timeout: 20000,
  });

  await expect(
    page.locator(".game-status")
  ).toContainText("White to move");
});

test("Chess side panel appears below board on mobile", async ({ page }) => {
  await page.goto("/play");

  const board = await page
    .locator(".chess-board-container")
    .boundingBox();

  const panel = await page
    .locator(".chess-side-panel")
    .boundingBox();

  expect(panel.y).toBeGreaterThanOrEqual(
    board.y + board.height - 1
  );

  await expect(
    page.locator(".board-settings")
  ).toBeVisible();

  await expect(
    page.locator(".move-history")
  ).toBeVisible();
});

test("Computer game works on mobile", async ({ page }) => {
  await page.goto("/play/computer");

  await expect(
    page.locator(".bot-card")
  ).toHaveCount(6);

  await page.locator(".bot-card").first().tap();

  await page.getByRole("button", {
    name: /Play White/,
  }).tap();

  await page.getByRole("button", {
    name: "Start Game",
    exact: true,
  }).tap();

  await move(page, "e2", "e4");

  await expect(
    page.locator(".game-status")
  ).toContainText("White to move", {
    timeout: 40000,
  });

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeEnabled();

  await checkNoOverflow(page);
});

const mobileSizes = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

for (const size of mobileSizes) {
  test(`Layout fits ${size.width}px mobile screen`, async ({ page }) => {
    await page.setViewportSize(size);

    for (const route of ["/", "/play", "/play/computer"]) {
      await page.goto(route);

      await expect(
        page.locator(".mobile-nav")
      ).toBeVisible();

      await checkNoOverflow(page);
    }
  });
}