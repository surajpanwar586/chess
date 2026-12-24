import { test, expect } from "@playwright/test";

const pages = [
  {
    name: "Home",
    path: "/",
    heading: "Welcome back, Champion.",
  },
  {
    name: "Play",
    path: "/play",
    heading: "Play Chess",
  },
  {
    name: "Puzzles",
    path: "/puzzles",
    heading: "Chess Puzzles",
  },
  {
    name: "Learn",
    path: "/learn",
    heading: "Learn Chess",
  },
  {
    name: "Watch",
    path: "/watch",
    heading: "Watch live games",
  },
  {
    name: "Community",
    path: "/community",
    heading: "Chess Community",
  },
  {
    name: "Profile",
    path: "/profile",
    heading: "Profile",
  },
];

function menuLink(page, path) {
  return page.locator(
    `.sidebar .menu-link[href="${path}"]`
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

// Test all seven sidebar destinations.

for (const item of pages) {
  test(`Sidebar opens ${item.name} page`, async ({ page }) => {
    await menuLink(page, item.path).click();

    await expect(page).toHaveURL(
      `http://127.0.0.1:5173${item.path}`
    );

    await expect(
      page.getByRole("heading", {
        name: item.heading,
        exact: true,
        level: 1,
      })
    ).toBeVisible();
  });
}

test("All seven desktop menu links are available", async ({ page }) => {
  await expect(
    page.locator(".sidebar .menu-link")
  ).toHaveCount(7);

  for (const item of pages) {
    await expect(
      menuLink(page, item.path)
    ).toBeVisible();
  }
});

test("Active menu changes with navigation", async ({ page }) => {
  for (const item of pages) {
    await menuLink(page, item.path).click();

    await expect(
      menuLink(page, item.path)
    ).toHaveClass(/\bactive\b/);

    await expect(
      page.locator(".sidebar .menu-link.active")
    ).toHaveCount(1);
  }
});

test("Browser back and forward navigation works", async ({ page }) => {
  await menuLink(page, "/puzzles").click();
  await menuLink(page, "/learn").click();

  await page.goBack();

  await expect(page).toHaveURL(/\/puzzles$/);

  await expect(
    page.getByRole("heading", {
      name: "Chess Puzzles",
      exact: true,
    })
  ).toBeVisible();

  await page.goForward();

  await expect(page).toHaveURL(/\/learn$/);

  await expect(
    page.getByRole("heading", {
      name: "Learn Chess",
      exact: true,
    })
  ).toBeVisible();
});

test("Home Play Online button opens chess gameplay", async ({ page }) => {
  await page.locator(".home-play-card.online").click();

  await expect(page).toHaveURL(/\/play$/);

  await expect(
    page.locator(".chess-board-container")
  ).toBeVisible();

  await expect(
    page.getByText("White to move", {
      exact: true,
    })
  ).toBeVisible();
});

test("Home Play Computer button opens bot selection", async ({ page }) => {
  await page.locator(".home-play-card.computer").click();

  await expect(page).toHaveURL(/\/play\/computer$/);

  await expect(
    page.locator(".bot-card")
  ).toHaveCount(6);

  await expect(
    page.getByRole("button", {
      name: "Start Game",
      exact: true,
    })
  ).toBeVisible();
});

test("Home Daily Puzzles card opens Puzzles page", async ({ page }) => {
  await page.locator(".home-feature-card")
    .filter({ hasText: "Daily Puzzles" })
    .click();

  await expect(page).toHaveURL(/\/puzzles$/);

  await expect(
    page.getByRole("heading", {
      name: "Chess Puzzles",
      exact: true,
    })
  ).toBeVisible();
});

test("Home Chess Lessons card opens Learn page", async ({ page }) => {
  await page.locator(".home-feature-card")
    .filter({ hasText: "Chess Lessons" })
    .click();

  await expect(page).toHaveURL(/\/learn$/);

  await expect(
    page.getByRole("heading", {
      name: "Learn Chess",
      exact: true,
    })
  ).toBeVisible();
});

test("Play menu remains active on computer page", async ({ page }) => {
  await page.locator(".home-play-card.computer").click();

  await expect(page).toHaveURL(/\/play\/computer$/);

  await expect(
    menuLink(page, "/play")
  ).toHaveClass(/\bactive\b/);

  await expect(
    page.locator(".sidebar .menu-link.active")
  ).toHaveCount(1);
});

test("Unknown route displays Home page", async ({ page }) => {
  await page.goto("/unknown-test-page");

  await expect(
    page.getByRole("heading", {
      name: "Welcome back, Champion.",
      exact: true,
    })
  ).toBeVisible();
});

test("Credits and Licences link is available", async ({ page }) => {
  const credits = page.locator(".sidebar .credits-link");

  await expect(credits).toBeVisible();

  await expect(credits).toHaveAttribute(
    "href",
    "/CREDITS.md"
  );

  await expect(credits).toHaveAttribute(
    "target",
    "_blank"
  );

  const response = await page.request.get("/CREDITS.md");

  expect(response.ok()).toBe(true);

  expect(
    response.headers()["content-type"]
  ).not.toContain("text/html");

  expect(
    (await response.text()).trim().length
  ).toBeGreaterThan(0);
});