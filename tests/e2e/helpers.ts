import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import type { Database } from "../../types/database";

const base = "http://localhost:3100";
const mailbox = "http://127.0.0.1:54324/api/v1";
export const password = "a-long-password-for-tests";

/** Only ever the local stack: tests/support/require-supabase.ts refuses anything else. */
export const admin = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SECRET_KEY as string,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

export const newName = (prefix: string) => `${prefix}-${randomBytes(4).toString("hex")}`;

/** Every test comes from the same address, so earlier runs would use up the limits. */
export async function forgetRateLimits() {
  await admin.from("rate_limits").delete().neq("key", "");
}

export async function removeUser(username: string) {
  const { data } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (!data) return;
  const { error } = await admin.auth.admin.deleteUser(data.id);
  if (error) throw error;
}

export async function emailedLink(email: string, type: "email" | "recovery" = "email"): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const found = await (await fetch(`${mailbox}/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const message = await (await fetch(`${mailbox}/message/${found.messages[0].ID}`)).json();
    link = message.HTML.match(/href="([^"]+\/auth\/confirm[^"]+)"/)?.[1].replaceAll("&amp;", "&");
    expect(link).toContain(`type=${type}`);
  }).toPass({ timeout: 15_000 });
  const url = new URL(link as string);
  return `${base}${url.pathname}${url.search}`;
}

/** Fills in the sign-up form. The link is then in the email. */
export async function askForAccount(page: Page, username: string) {
  const email = `${username}@example.com`;
  if (!page.url().includes("/signup")) await page.goto(`/signup?u=${username}`);
  await expect(page.getByText(`${username} is free.`)).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create my page" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  return email;
}

/** Signs up with the form and the link in the email, like a person would. */
export async function signUp(page: Page, username: string) {
  const email = await askForAccount(page, username);
  await page.goto(await emailedLink(email));
  await page.waitForURL(/\/onboarding/);
  return email;
}

/** Instagram's picture server isn't there in tests, so a drawing stands in for every cover. */
export async function withCovers(context: BrowserContext) {
  const body = readFileSync("public/samples/m1.webp");
  await context.route(/cdninstagram\.com/, (route) => route.fulfill({ contentType: "image/webp", body }));
  return context;
}

/** Someone who has never been here before. Orbit doesn't count headless browsers, so this one says it's ordinary. */
export async function visitor(browser: Browser): Promise<Page> {
  const userAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
  return (await withCovers(await browser.newContext({ userAgent }))).newPage();
}

/** A creator who is already there: a live page with one public journey of three episodes. */
export async function creatorWithJourney(username: string): Promise<{ id: string; journeyId: string }> {
  const must = <T extends { error: unknown }>(result: T) => {
    if (result.error) throw result.error;
    return result;
  };
  const created = must(await admin.auth.admin.createUser({ email: `${username}@example.com`, password, email_confirm: true, user_metadata: { username } }));
  const profile_id = (created.data.user as { id: string }).id;
  const [account, journeyId] = [randomUUID(), randomUUID()];
  must(await admin.from("connected_accounts").insert({ id: account, profile_id, provider_account_id: `8${Date.now()}${randomBytes(2).readUInt16BE()}`, username: "kavya.makes" }));
  must(await admin.from("journeys").insert({
    id: journeyId, profile_id, connected_account_id: account, title: "Sixty mornings", slug: "sixty-mornings", series_key: "sixty", visibility: "public",
    signature: { version: 1, key: "sixty", words: ["sixty"], label: "Day", total: null, tags: [] },
  }));
  const reels = [1, 2, 3].map((day) => ({
    id: randomUUID(), profile_id, connected_account_id: account, provider_media_id: `${account}-${day}`, media_type: "VIDEO", media_product_type: "REELS",
    caption: `Day ${day} of Sixty mornings. Around the lake.`, permalink: `https://www.instagram.com/reel/x${day}/`, published_at: new Date(Date.UTC(2026, 11, day)).toISOString(),
  }));
  must(await admin.from("media_items").insert(reels));
  must(await admin.from("journey_media").insert(
    reels.map(({ id }, i) => ({ journey_id: journeyId, media_id: id, profile_id, status: "included", decided_by: "engine", episode_label: "Day", episode_number: i + 1 })),
  ));
  must(await admin.from("published_profiles").insert({
    profile_id, draft_revision: 1,
    document: { version: 1, displayName: "Kavya Menon", bio: "", avatarPath: null, appearance: { look: "plain", picture: null }, widgets: [] },
  }));
  must(await admin.from("profiles").update({ onboarding_step: "done", onboarding_completed_at: new Date().toISOString() }).eq("id", profile_id));
  return { id: profile_id, journeyId };
}

type Reel = { id: string; caption: string; daysAgo: number };

/** Chooses which pretend Instagram account answers, and posts to it. */
export async function pretendMeta(scenario: string, reels: Reel[] = [], remove: string[] = []) {
  const add = reels.map(({ id, caption, daysAgo }) => ({
    id,
    caption,
    media_type: "VIDEO",
    media_product_type: "REELS",
    thumbnail_url: `https://scontent.cdninstagram.com/v/${id}.jpg`,
    permalink: `https://www.instagram.com/reel/${id}/`,
    timestamp: new Date(Date.now() - daysAgo * 86_400_000).toISOString().replace(/\.\d+Z$/, "+0000"),
  }));
  const response = await fetch("http://localhost:3101/__control", {
    method: "POST",
    body: JSON.stringify({ scenario, add, remove }),
  });
  return (await response.json()) as { media: { id: string; caption?: string }[] };
}

export const runSchedule = () =>
  fetch(`${base}/api/cron/sync`, { headers: { authorization: `Bearer ${process.env.SYNC_JOB_SECRET}` } });

/**
 * Nothing private is in the response, not even in the parts a browser wouldn't
 * show. Production answers 200 here, as docs/architecture.md explains.
 */
export async function expectClosed(path: string, secrets: string[]) {
  await expect(async () => {
    const html = await (await fetch(base + path)).text();
    expect(html).toContain("Nothing lives here yet");
    expect(html).toContain('<meta name="robots" content="noindex"');
    for (const secret of secrets) expect(html).not.toContain(secret);
  }).toPass({ timeout: 20_000 });
}
