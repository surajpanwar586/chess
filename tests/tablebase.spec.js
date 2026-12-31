import { test, expect } from "@playwright/test";

const queen = "7k/8/5K2/6Q1/8/8/8/8 w - - 0 1";
const endpoint = "https://tablebase.lichess.ovh/**";
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function load(page, fen = queen) {
  await page.locator("#study-input").fill(fen);
  await button(page, "Load").click();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/analysis");
  await expect(page.locator("#study-input")).toBeVisible();
  await expect(button(page, "Check tablebase")).toHaveCount(0);
});

test("queen ending has a winning move and reuses the result", async ({ page }) => {
  const requests = [];
  await page.route(endpoint, route => {
    requests.push(new URL(route.request().url()).searchParams.get("fen"));
    return route.fulfill({ json: { category: "win", moves: [{ uci: "g5g7" }] } });
  });
  await load(page);
  expect(requests).toEqual([]);
  await button(page, "Check tablebase").click();
  await expect(page.getByText("White wins with perfect play")).toBeVisible();
  await button(page, "Try Qg7#").click();
  await expect(page.getByText("White wins by checkmate")).toBeVisible();
  await button(page, "Previous").click();
  await expect(button(page, "Try Qg7#")).toBeVisible();
  expect(requests).toEqual([queen]);
});

test("seven pieces, side to move, illegal suggestion and castling", async ({ page }) => {
  await page.route(endpoint, route => route.fulfill({ json: { category: "loss", moves: [{ uci: "e2e8" }] } }));
  await load(page, "7k/8/5K2/6Q1/8/8/PPPP4/8 b - - 0 1");
  await button(page, "Check tablebase").click();
  await expect(page.getByText("White wins with perfect play")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Try / })).toHaveCount(0);
  await load(page, "4k3/8/8/8/8/8/8/4K2R w K - 0 1");
  await expect(page.getByText(/Unavailable while castling/)).toBeVisible();
  await expect(button(page, "Check tablebase")).toHaveCount(0);
});

test("network errors allow retry and a 429 blocks immediate repeats", async ({ page }) => {
  let count = 0;
  await page.route(endpoint, route => ++count === 1 ? route.abort() : route.fulfill({ status: 429 }));
  await load(page);
  await button(page, "Check tablebase").click();
  await expect(page.getByText(/Tablebase unavailable/)).toBeVisible();
  await button(page, "Check tablebase").click();
  await expect(page.getByText(/Too many requests/)).toBeVisible();
  await button(page, "Check tablebase").click();
  await expect(page.getByText(/seconds before retrying/)).toBeVisible();
  expect(count).toBe(2);
});

test("a late response stays with its original position", async ({ page }) => {
  let respond;
  await page.route(endpoint, route => new Promise(resolve => {
    respond = async () => { await route.fulfill({ json: { category: "win" } }); resolve(); };
  }));
  await load(page);
  await button(page, "Check tablebase").click();
  await expect.poll(() => typeof respond).toBe("function");
  await load(page, queen.replace(" w ", " b "));
  await respond();
  await expect(button(page, "Check tablebase")).toBeVisible();
  await expect(page.getByText(/White wins with perfect play/)).toHaveCount(0);
});
