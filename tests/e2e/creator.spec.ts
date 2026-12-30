import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { admin, expectClosed, forgetRateLimits, newName, pretendMeta, removeUser, runSchedule, signUp, visitor, withCovers } from "./helpers";

const name = newName("maker");
const journeyPath = `/${name}/journey/road-to-radiant`;
const reelId = (n: number) => `1799${String(Date.now()).slice(-7)}${n}`;

test.describe.configure({ mode: "serial" });

let context: BrowserContext;
let page: Page;

test.beforeAll(async ({ browser }) => {
  await forgetRateLimits();
  context = await withCovers(await browser.newContext());
  page = await context.newPage();
});
test.afterAll(async () => {
  await context.close();
  await removeUser(name);
});

test("a creator connects Instagram and gets a journey", async () => {
  await pretendMeta(name);
  await signUp(page, name);

  await test.step("cancelling at Meta is not an error", async () => {
    await page.goto("/onboarding/instagram");
    await page.locator("a[href*='/connect']:visible").first().click();
    await page.getByRole("link", { name: "Cancel" }).click();
    await page.waitForURL(/result=/);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  });

  await test.step("connects, and Orbit finds the series", async () => {
    await page.locator("a[href*='/connect']:visible").first().click();
    await page.getByRole("link", { name: "Allow" }).click();
    await page.waitForURL(/result=/);
    await page.locator("a:visible", { hasText: "Watch them" }).first().click();
    await expect(page.locator("h1:visible", { hasText: "found" })).toBeVisible({ timeout: 25_000 });
  });

  await test.step("nothing is shown before the creator says yes", async () => {
    const { count } = await admin.from("journeys").select("id, profiles!inner(username)", { count: "exact", head: true }).eq("profiles.username", name);
    expect(count).toBe(0);
  });

  await test.step("keeps the journey and goes live", async () => {
    const card = page.locator("main:visible section").filter({ hasText: "Road to Radiant" });
    await card.getByRole("button", { name: "Keep it on my page" }).click();
    await expect(card.getByText(/Kept/)).toBeVisible();
    await page.locator("a:visible", { hasText: "Carry on" }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Maker Rao");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForURL(/step=links/);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForURL(/step=look/);
    await page.getByRole("button", { name: /live/i }).first().click();
    await expect(page.getByRole("heading", { name: "Your page is live" })).toBeVisible();
  });
});

test("a visitor follows the journey from the start", async ({ browser }) => {
  const guest = await visitor(browser);
  await guest.goto(`/${name}`);
  await guest.getByRole("link", { name: /Road to Radiant/ }).first().click();
  await guest.waitForURL(`**${journeyPath}`);
  // The first twelve show at once, the rest on request.
  await guest.getByRole("button", { name: /^Show the next/ }).click();
  const numbers = (await guest.locator(".jg a").allInnerTexts()).map((text) => Number(text.match(/\d+/)?.[0]));
  expect(numbers.length).toBeGreaterThanOrEqual(16);
  expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  await expect(guest.getByText(/he said ONE more game|my full setup tour/)).toHaveCount(0);

  await guest.locator(".jg a").first().click();
  const reader = guest.locator("dialog[open]");
  await expect(reader).toBeVisible();
  await expect(reader.getByRole("link", { name: /Instagram/ })).toHaveAttribute("href", /^https:\/\/www\.instagram\.com\/reel\//);
  await guest.keyboard.press("Escape");
  await expect(reader).toHaveCount(0);
});

test("a new Reel joins by itself, and an unrelated one doesn't", async ({ browser }) => {
  const [next, joke] = [reelId(1), reelId(2)];
  await pretendMeta(name, [
    { id: next, caption: "Day 21 of Road to Radiant, promoted at last #valorant", daysAgo: 0 },
    { id: joke, caption: "my cat walked over the keyboard", daysAgo: 0 },
  ]);
  const { data: profile } = await admin.from("profiles").select("id").eq("username", name).single();
  await admin
    .from("connected_accounts")
    .update({ next_sync_at: new Date(Date.now() - 60_000).toISOString() })
    .eq("profile_id", profile!.id);

  expect((await fetch("http://localhost:3100/api/cron/sync")).status).toBe(404);
  const response = await runSchedule();
  expect(response.status).toBe(200);

  const guest = await visitor(browser);
  await expect(async () => {
    await guest.goto(journeyPath);
    await guest.getByRole("button", { name: "Latest first" }).click();
    await expect(guest.locator(".jg a").first()).toContainText("Promoted at last", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(guest.getByText("my cat walked over the keyboard")).toHaveCount(0);

  // Running it again must not add anything twice.
  const total = await guest.locator(".jh > p").innerText();
  await runSchedule();
  await guest.reload();
  await expect(guest.locator(".jh > p")).toHaveText(total);
});

test("a private journey disappears for everyone else", async ({ browser, request }) => {
  const sitemap = async () => (await request.get("/sitemap.xml")).text();
  expect(await sitemap()).toContain(journeyPath);
  await page.goto("/dashboard/journeys");
  await page.getByRole("link", { name: /Road to Radiant/ }).filter({ visible: true }).first().click();
  await page.waitForURL(/\/dashboard\/journeys\/[0-9a-f-]{36}/);
  await page.locator("label:visible", { hasText: "Only me" }).click();
  await expectClosed(journeyPath, ["Road to Radiant", "Promoted at last"]);
  expect(await sitemap()).not.toContain(journeyPath);
  const guest = await visitor(browser);
  await guest.goto(`/${name}`);
  await expect(guest.getByRole("heading", { level: 1 })).toHaveText("Maker Rao");
  await expect(guest.getByText("Road to Radiant")).toHaveCount(0);
});

test("the creator sees the visits in analytics", async () => {
  await page.goto("/dashboard/analytics");
  await expect(page.locator("main:visible")).toContainText(/visit/i);
  const { data } = await admin
    .from("analytics_events")
    .select("kind, profiles!inner(username)")
    .eq("profiles.username", name);
  const kinds = new Set(data?.map((event) => event.kind));
  expect(kinds.has("profile_view")).toBe(true);
  expect(kinds.has("journey_view")).toBe(true);
});
