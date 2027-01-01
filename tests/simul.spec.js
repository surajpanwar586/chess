import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import { randomUUID } from "node:crypto";

const routePath = "/community/simul";
const host = "abc00000-0000-4000-8000-000000000001";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const boards = page => page.locator(".simul-boards button");

// Keep the real room, REST reads and move submission. Simulate Supabase and
// deliver game updates to independent browser contexts without real accounts.
function fixture() {
  const games = new Map();
  const clients = [];
  const joins = [];
  async function publish(game) {
    await Promise.all(clients.filter(p => !p.isClosed()).map(page =>
      page.evaluate(row => window.dispatchEvent(new CustomEvent("test-game", { detail: row })), game)));
  }
  async function connect(page, user) {
    clients.push(page);
    await page.addInitScript(id => localStorage.setItem("sb-127-auth-token", JSON.stringify({
      user: { id, user_metadata: {}, email: "player@example.invalid" },
      access_token: "fake", refresh_token: "fake", expires_at: 4102444800,
    })), user);
    await page.route("**/src/utils/supabase.js*", async route => {
      const source = await (await route.fetch()).text();
      const body = source.replace(/const supabaseUrl = [^;]+;/, 'const supabaseUrl = "http://127.0.0.1:59998";') + `
        supabase.channel = () => ({
          on(type, filter, callback) {
            if (type === "postgres_changes" && filter.table === "games") {
              this.listener = e => {
                if (filter.filter === "id=eq." + e.detail.id) callback({ new: e.detail });
              };
              window.addEventListener("test-game", this.listener);
            }
            return this;
          },
          subscribe(callback) { queueMicrotask(() => callback?.("SUBSCRIBED")); return this; },
          track: async () => "ok", presenceState: () => ({}),
        });
        supabase.removeChannel = async channel => window.removeEventListener("test-game", channel.listener);
      `;
      await route.fulfill({ contentType: "application/javascript", body });
    });
    await page.route("http://127.0.0.1:59998/**", async route => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const data = req.postDataJSON() || {};
      const send = json => route.fulfill({ json });
      if (path.endsWith("/game-invite")) {
        const id = data.gameId || randomUUID();
        if (data.action === "create") {
          games.set(id, { id, white_id: user, black_id: null, status: "waiting", rated: false,
            fen: new Chess().fen(), move_number: 0, state_version: 0, pgn: "",
            initial_time_seconds: 1800, increment_seconds: 0, white_remaining_ms: 1800000,
            black_remaining_ms: 1800000, last_move_at: null });
        } else {
          joins.push(user);
          const game = games.get(id);
          if (!game.black_id && user !== game.white_id) {
            Object.assign(game, { black_id: user, status: "active", state_version: 1 });
            await publish(game);
          }
        }
        return send({ gameId: id, invitePath: "/play/online/" + id, color: user === host ? "white" : "black" });
      }
      if (path.endsWith("/games")) return send(games.get(url.searchParams.get("id")?.slice(3)) || []);
      if (path.endsWith("/game_server_time_ms")) return send(Date.now());
      if (path.endsWith("/make-move")) {
        const game = games.get(data.gameId);
        const chess = new Chess(game.fen);
        expect(user).toBe(chess.turn() === "w" ? game.white_id : game.black_id);
        expect(data.expectedMoveNumber).toBe(game.move_number);
        chess.move(data);
        Object.assign(game, { fen: chess.fen(), move_number: game.move_number + 1,
          state_version: game.state_version + 1, last_move_at: new Date().toISOString() });
        await publish(game);
        return send({ game });
      }
      return send([]);
    });
  }
  return { connect, games, publish, joins };
}

async function move(page, from, to) {
  await expect(page.locator(".friend-panel")).toContainText("Your turn");
  for (const square of [from, to]) await page.locator('[data-square="' + square + '"]').click();
  await expect(page.locator(".friend-panel")).toContainText(/Opponent['’]s turn/);
}

test("Simul link is visible in Community and guests must sign in", async ({ page }) => {
  await page.goto("/community");
  await page.getByRole("link", { name: /Simultaneous Chess/ }).click();
  await expect(page.getByText("Sign in to host up to three games at once.")).toBeVisible();
  await expect(button(page, "Add board")).toHaveCount(0);
});

test("a failed invitation preserves the first board and supports retry", async ({ page }) => {
  const { connect, games } = fixture();
  await connect(page, host);
  await page.goto(routePath);
  await expect(page).toHaveTitle(/Simultaneous Chess/);
  await button(page, "Add board").click();
  const invite = page.locator(".friend-panel input[readonly]");
  await expect(invite).toBeVisible();
  const first = await invite.inputValue();
  await page.getByRole("combobox", { name: "New board time" }).selectOption("15+10");
  await page.route("**/functions/v1/game-invite", route => {
    expect(route.request().postDataJSON()).toEqual({ action: "create", timeControl: "15+10" });
    return route.fulfill({ status: 429, json: { error: "Try again shortly." } });
  }, { times: 1 });
  await button(page, "Add board").click();
  await expect(page.getByText("Try again shortly.")).toBeVisible();
  await expect(invite).toHaveValue(first);
  await button(page, "Add board").click();
  await expect(boards(page)).toHaveCount(2);
  await expect(invite).not.toHaveValue(first);
  expect(games.size).toBe(2);
});

test("Simul host plays three independent opponents, restores and removes a finished board", async ({ page, browser }) => {
  test.setTimeout(100000);
  const { connect, games, publish, joins } = fixture();
  await connect(page, host);
  await page.goto(routePath);
  const friends = [];
  try {
    for (let i = 0; i < 3; i++) {
      await button(page, "Add board").click();
      const invite = page.locator(".friend-panel input[readonly]");
      await expect(invite).toBeVisible();
      const link = await invite.inputValue();
      const friend = await browser.newPage();
      friends.push(friend);
      await connect(friend, randomUUID());
      await friend.goto(link);
      await expect(boards(page).nth(i)).toContainText("Your turn");
    }
    await expect(button(page, "Add board")).toHaveCount(0);
    await expect(boards(page)).toHaveCount(3);
    await expect(page.locator(".simul-boards [role=timer]")).toHaveCount(3);
    await expect(page.locator("[data-square]")).toHaveCount(64);
    await boards(page).first().click();
    await move(page, "e2", "e4");
    await button(page, "Next turn").click();
    await expect(boards(page).nth(1)).toHaveAttribute("aria-pressed", "true");
    await move(page, "d2", "d4");
    await move(friends[0], "e7", "e5");
    await expect(boards(page).first()).toContainText("Your turn");
    await expect(page.locator('[data-square="d4"] img')).toBeVisible();
    await button(page, "Next turn").click();
    await move(page, "g1", "f3");
    expect([...games.values()].map(game => game.move_number)).toEqual([2, 1, 1]);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.reload();
    await expect(boards(page).first()).toContainText("Your turn");
    await expect(page.locator('[data-square="e5"] img')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    expect(joins).not.toContain(host);
    const first = [...games.values()][0];
    Object.assign(first, { status: "finished", result: "1-0", end_reason: "resignation", state_version: 9 });
    await publish(first);
    await expect(boards(page).first()).toContainText("Won");
    await button(page, "Remove board").click();
    await expect(boards(page)).toHaveCount(2);
    await expect(button(page, "Add board")).toBeEnabled();
  } finally {
    await Promise.all(friends.map(friend => friend.close()));
  }
});
