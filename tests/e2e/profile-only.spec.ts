import { expect, test } from "@playwright/test";
import { expectClosed, forgetRateLimits, newName, password, removeUser, signUp, visitor } from "./helpers";

const name = newName("river");

test.beforeAll(forgetRateLimits);
test.afterAll(() => removeUser(name));

test("someone without Instagram makes a page, changes it and takes it down", async ({ page, browser }) => {
  await test.step("claims an address on the landing page", async () => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Your digital world, in one place/);
    await page.getByRole("textbox").first().fill(name);
    await page.getByRole("button", { name: "Claim it" }).first().click();
    await page.waitForURL(`**/signup?u=${name}`);
  });

  const email = await test.step("signs up and confirms the email", () => signUp(page, name));

  await test.step("sets up a page with links only", async () => {
    await page.locator("a:visible, button:visible").filter({ hasText: /links/i }).first().click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("River Studio");
    await page.getByRole("textbox", { name: "One line about you" }).fill("Ceramics from a small kiln.");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForURL(/step=links/);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForURL(/step=look/);
    await page.getByRole("button", { name: /live/i }).first().click();
    await expect(page.getByRole("heading", { name: "Your page is live" })).toBeVisible();
  });

  const guest = await visitor(browser);
  await test.step("the page is public", async () => {
    await guest.goto(`/${name}`);
    await expect(guest.getByRole("heading", { level: 1 })).toHaveText("River Studio");
    await expect(guest.getByText(/follow|subscribe|message me/i)).toHaveCount(0);
  });

  await test.step("a draft stays private until it's published", async () => {
    await page.goto("/dashboard/editor");
    await page.getByRole("button", { name: "Add something" }).click();
    await page.getByRole("button", { name: /^Words/ }).click();
    await page.getByRole("region", { name: "Edit" }).locator("textarea").first().fill("Open studio in May");
    await expect(page.getByText("Saved. Not live yet")).toBeVisible();
    await guest.reload();
    await expect(guest.getByText("Open studio in May")).toHaveCount(0);
    await page.getByRole("button", { name: /Put changes live/ }).click();
    await expect(page.getByText("Your changes are live.")).toBeVisible();
    await expect(async () => {
      await guest.reload();
      await expect(guest.getByText("Open studio in May")).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
  });

  await test.step("nobody else can have the address", async () => {
    await guest.goto(`/signup?u=${name}`);
    await expect(guest.getByText(/^Taken\./)).toBeVisible();
  });

  await test.step("signed-out people don't reach the dashboard", async () => {
    await guest.goto("/dashboard/editor");
    await guest.waitForURL(/\/login\?next=/);
    await guest.getByLabel("Email").fill(email);
    await guest.getByLabel("Password").fill("not-the-password");
    await guest.getByRole("button", { name: "Sign in" }).click();
    await expect(guest.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
    await guest.getByLabel("Password").fill(password);
    await guest.getByRole("button", { name: "Sign in" }).click();
    await guest.waitForURL(/\/dashboard\/editor/);
  });

  await test.step("the page can be taken down", async () => {
    await page.goto("/dashboard/settings/privacy");
    await page.getByRole("switch", { name: "Let people open my page" }).click();
    await expectClosed(`/${name}`, ["River Studio", "Open studio in May", "small kiln"]);
  });
});
