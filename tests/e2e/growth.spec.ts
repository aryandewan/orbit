import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { admin, askForAccount, creatorWithJourney, emailedLink, forgetRateLimits, newName, password, removeUser, visitor, withCovers } from "./helpers";

const host = newName("host");
const journeyPath = `/${host}/journey/sixty-mornings`;
const names: string[] = [host];
const newcomer = () => {
  const name = newName("new");
  names.push(name);
  return name;
};

let hostId = "";
let journeyId = "";
test.beforeAll(async () => {
  ({ id: hostId, journeyId } = await creatorWithJourney(host));
});
// Everyone here signs up from the same address, which would soon be too often.
test.beforeEach(forgetRateLimits);
test.afterAll(async () => {
  await Promise.all(names.map(removeUser));
});

/** A phone with a page open inside Instagram, which is where most visitors are. */
async function insideInstagram(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23A341 Instagram 385.0.0.33.70 (iPhone17,2; iOS 19_0; en_GB; en; scale=3.00; 1206x2622)",
    viewport: { width: 390, height: 664 },
    isMobile: true,
    hasTouch: true,
  });
  return (await withCovers(context)).newPage();
}

const fitsTheScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

const idOf = async (username: string) => (await admin.from("profiles").select("id").eq("username", username).single()).data!.id;
const cameFrom = async (profileId: string) =>
  (await admin.from("acquisitions").select("referrer_id, journey_id, via").eq("profile_id", profileId).maybeSingle()).data;

/** What was counted for one place, once the last beacon has landed. */
const counted = (via: string, kind: string) =>
  expect.poll(async () => (await admin.from("invite_events").select("id").match({ profile_id: hostId, via, kind })).data?.length);

async function signIn(page: Page, username: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${username}@example.com`);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/onboarding|\/dashboard/);
}

test("a reader inside Instagram's browser becomes a creator in another one", async ({ browser }) => {
  const page = await insideInstagram(browser);
  const name = newcomer();

  await test.step("reads everything first, without an account", async () => {
    await page.goto(journeyPath);
    await expect(page.locator(".jg a")).toHaveCount(3);
    expect(await page.locator(".jg a").last().evaluate((last) => Boolean(last.compareDocumentPosition(document.querySelector(".iv") as Element) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    expect(await fitsTheScreen(page)).toBe(true);
    await page.locator(".iv").scrollIntoViewIfNeeded();
    await expect(page.getByRole("heading", { name: "Got a series of your own?" })).toBeVisible();
    await counted("journey", "invite_seen").toBe(1);
  });

  await test.step("taps, and the way back survives a refresh", async () => {
    await page.getByRole("link", { name: "Start your own journey" }).tap();
    await page.waitForURL(`**/signup?from=${host}&via=journey&journey=sixty-mornings`);
    await counted("journey", "invite_tapped").toBe(1);
    await page.reload();
    await expect(page.getByRole("link", { name: "Back to Sixty mornings" })).toHaveAttribute("href", journeyPath);
    await expect(page.getByText("Your own journeys will live here, in order.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
    expect(await fitsTheScreen(page)).toBe(true);
  });

  await test.step("signs up here and carries on somewhere else", async () => {
    await page.getByLabel("Your address").fill(name);
    const email = await askForAccount(page, name);
    await expect(page.getByText("Open it in any browser and carry on from there.")).toBeVisible();
    expect(await cameFrom(await idOf(name))).toEqual({ referrer_id: hostId, journey_id: journeyId, via: "journey" });

    const elsewhere = await visitor(browser);
    await elsewhere.goto(await emailedLink(email));
    await expect(elsewhere.getByText("Your email is confirmed. Sign in to carry on.")).toBeVisible();
    await elsewhere.getByLabel("Email").fill(email);
    await elsewhere.getByLabel("Password").fill(password);
    await elsewhere.getByRole("button", { name: "Sign in" }).click();
    // They came for a journey, so Orbit doesn't ask where to start.
    await elsewhere.waitForURL(/\/onboarding\/instagram/);
    await elsewhere.goto("/onboarding?step=start");
    await expect(elsewhere.getByRole("heading", { name: "Where should we start?" })).toBeVisible();
  });

  await test.step("the creator's own numbers say nothing about it", async () => {
    const kinds = (await admin.from("analytics_events").select("kind").eq("profile_id", hostId)).data?.map(({ kind }) => kind) ?? [];
    expect(kinds.filter((kind) => kind.startsWith("invite"))).toEqual([]);
  });
});

test("a visitor starts from the foot of a page, and Orbit stops inviting once they've joined", async ({ browser }) => {
  const page = await visitor(browser);
  const name = newcomer();
  const foot = page.locator(".of");

  await test.step("signs up and confirms in the same browser", async () => {
    await page.goto(`/${host}`);
    await expect(foot.getByText("Powered by")).toBeVisible();
    await foot.getByRole("link", { name: "Create your own page" }).click();
    await page.waitForURL(`**/signup?from=${host}&via=page`);
    await expect(page.getByRole("link", { name: "Back to Kavya Menon’s page" })).toBeVisible();
    await page.getByLabel("Your address").fill(name);
    await page.goto(await emailedLink(await askForAccount(page, name)));
    await expect(page.getByRole("heading", { name: "Where should we start?" })).toBeVisible();
    expect(await cameFrom(await idOf(name))).toEqual({ referrer_id: hostId, journey_id: null, via: "page" });
  });

  await test.step("halfway: every way in leads back to their own setup", async () => {
    await page.goto(`/${host}`);
    await foot.getByRole("link", { name: "Finish your page" }).click();
    await page.waitForURL(/\/onboarding$/);
    await page.goto(`/signup?from=${host}&via=page`);
    await page.waitForURL(/\/onboarding$/);
  });

  await test.step("with a page of their own: every way in leads home", async () => {
    const id = await idOf(name);
    await admin.from("published_profiles").insert({
      profile_id: id, draft_revision: 1, document: { version: 1, displayName: "Thandi", bio: "", avatarPath: null, appearance: { look: "night", picture: null }, widgets: [] },
    });
    await admin.from("profiles").update({ onboarding_step: "done", onboarding_completed_at: new Date().toISOString() }).eq("id", id);
    await page.goto(`/signup?from=${host}&via=page`);
    await page.waitForURL(/\/dashboard$/);

    await page.goto(journeyPath);
    await page.locator(".iv").scrollIntoViewIfNeeded();
    await expect(page.getByRole("link", { name: "Connect Instagram" })).toHaveAttribute("href", "/onboarding/instagram");
    await page.goto(`/${host}`);
    await foot.getByRole("link", { name: "Go to your page" }).click();
    await page.waitForURL(`**/${name}`);
    await expect(foot.getByText("This is what visitors see.")).toBeVisible();
    await expect(foot.getByRole("link", { name: "Edit your page" })).toHaveAttribute("href", "/dashboard/editor");
  });

  await counted("page", "invite_tapped").toBe(1);
});

test("the creator doesn't get invited to their own page", async ({ browser }) => {
  const page = await visitor(browser);
  await signIn(page, host);
  await page.goto(journeyPath);
  await page.locator(".jf").scrollIntoViewIfNeeded();
  await expect(page.getByRole("link", { name: "Edit this journey" })).toHaveAttribute("href", `/dashboard/journeys/${journeyId}`);
  await expect(page.locator(".iv")).toHaveCount(0);
  await page.goto(journeyPath);
  await page.locator(".jg a").last().click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "That’s the latest" })).toBeVisible();
  await expect(page.getByText("Posting a series too?")).toHaveCount(0);
});

test("the end of the last episode invites too", async ({ browser }) => {
  const page = await visitor(browser);
  await page.goto(journeyPath);
  await page.locator(".jg a").last().click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Day 4", { exact: true })).toBeVisible();
  await page.getByText("Posting a series too?").getByRole("link").click();
  await page.waitForURL(`**/signup?from=${host}&via=episode&journey=sixty-mornings`);
  await counted("episode", "invite_tapped").toBe(1);
});

test("Google brings people back with where they came from", async ({ browser }) => {
  const page = await visitor(browser);
  // Google's own screen isn't there in tests. This holds what it was asked.
  let asked = new URL("http://localhost");
  await page.route(/\/auth\/v1\/authorize/, (route) => {
    asked = new URL(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<h1>Pretend Google</h1>" });
  });
  await page.goto(`/signup?from=${host}&via=journey&journey=sixty-mornings`);
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "Pretend Google" })).toBeVisible();
  expect(asked.searchParams.get("provider")).toBe("google");
  const back = new URL(asked.searchParams.get("redirect_to") as string);
  expect(back.pathname).toBe("/auth/callback");
  expect(Object.fromEntries(back.searchParams)).toEqual({ from: host, via: "journey", journey: "sixty-mornings", next: "/dashboard" });

  // An emailed link with the same challenge ends the way Google does: at the
  // callback, with a code only this browser can use, for a brand new account.
  const name = newcomer();
  const email = `${name}@example.com`;
  const auth = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1`;
  const made = await fetch(`${auth}/signup`, {
    method: "POST",
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string, "content-type": "application/json" },
    body: JSON.stringify({ email, password: randomUUID(), code_challenge: asked.searchParams.get("code_challenge"), code_challenge_method: "s256" }),
  });
  expect(made.status).toBe(200);
  const token = new URL(await emailedLink(email)).searchParams.get("token_hash") as string;
  // Home sends someone new on to their setup.
  await page.goto(`${auth}/verify?${new URLSearchParams({ token, type: "signup", redirect_to: back.href })}`);
  await page.waitForURL(/\/onboarding/);

  await page.getByLabel("Your address").fill(name);
  await expect(page.getByText(`${name} is free.`)).toBeVisible();
  await page.getByRole("button", { name: "Claim it" }).click();
  await page.waitForURL(/\/onboarding\/instagram/);
  expect(await cameFrom(await idOf(name))).toEqual({ referrer_id: hostId, journey_id: journeyId, via: "journey" });
});

test("a broken link or a broken counter never stops anyone", async ({ browser }) => {
  const page = await visitor(browser);

  await test.step("the invitation works when nothing behind it answers", async () => {
    await page.route(/\/api\/(viewer|events)/, (route) => route.abort());
    await page.goto(`/${host}`);
    await page.locator(".of").getByRole("link", { name: "Create your own page" }).click();
    await page.waitForURL(/\/signup\?from=/);
  });

  await test.step("odd addresses show the ordinary sign-up", async () => {
    for (const query of ["from=..%2Fadmin&via=page", `from=${host}&via=discount`, "from=nobody-has-this-name&via=page", "from=&via=&journey=", `from=${host}&from=x&via=page`]) {
      await page.goto(`/signup?${query}`);
      await expect(page.getByRole("heading", { name: "Claim your address" })).toBeVisible();
      await expect(page.getByRole("link", { name: /^Back to/ })).toHaveCount(0);
    }
  });

  await test.step("someone can still join from a page that is gone", async () => {
    const name = newcomer();
    await page.goto("/signup?from=nobody-has-this-name&via=journey&journey=gone");
    await page.getByLabel("Your address").fill(name);
    await page.goto(await emailedLink(await askForAccount(page, name)));
    await expect(page.getByRole("heading", { name: "Where should we start?" })).toBeVisible();
    expect(await cameFrom(await idOf(name))).toBeNull();
  });
});
