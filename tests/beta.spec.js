import { test, expect } from "@playwright/test";

test("Beta checklist saves only the results in this tab", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", {name: "Beta feedback"}).click();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,follow");
  await expect(page.locator(".beta-row")).toHaveCount(8);
  await expect(page.locator(".beta-row a").first()).toHaveAttribute("target", "_blank");
  await page.locator("select").first().selectOption("pass");
  await page.locator("select").nth(1).selectOption("skip");
  await page.getByLabel("Device and browser").fill("Private test device");
  await page.reload();
  await expect(page.locator(".beta-progress")).toContainText("1/8 tested");
  await expect(page.locator("select").nth(1)).toHaveValue("skip");
  await expect(page.getByLabel("Device and browser")).toHaveValue("");
});

test("Failed checks require details and edits invalidate the preview", async ({page}) => {
  await page.goto("/beta");
  const review = page.getByRole("button", {name:"Review feedback"});
  await page.getByLabel("Device and browser").fill("Android Chrome");
  await expect(review).toBeDisabled();
  await page.locator("select").first().selectOption("fail");
  await expect(review).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.locator("textarea").fill("Board & clock differ #1");
  await review.click();
  await expect(page.locator("pre")).toContainText("Blocking issue: Yes");
  await expect(page.locator("pre")).toContainText("board: fail");
  await expect(page.locator("article")).toContainText("Nothing has been sent");
  {
    const draft = new URL(await page.locator(".beta-mail").getAttribute("href"));
    expect(draft.protocol).toBe("mailto:");
    expect(draft.pathname).toContain("@");
    if (process.env.VITE_SUPPORT_EMAIL) expect(draft.pathname).toBe(process.env.VITE_SUPPORT_EMAIL);
    expect(draft.searchParams.get("body")).toBe(await page.locator("pre").textContent());
  }
  await page.locator("textarea").fill("Changed");
  await expect(page.locator("pre")).toHaveCount(0);
});

test("Hindi beta feedback fits small phones and supports manual copying", async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.goto("/beta");
  await page.locator(".language-button").click();
  await page.locator("select").first().selectOption("pass");
  await page.getByLabel("डिवाइस और ब्राउज़र").fill("Chrome");
  await page.getByText("रिपोर्ट देखें").click();
  await page.getByText("कॉपी करें", {exact:true}).click();
  await expect(page.locator("article")).toContainText("ऊपर की रिपोर्ट");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
