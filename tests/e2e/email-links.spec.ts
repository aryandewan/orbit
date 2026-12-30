import { expect, test } from "@playwright/test";
import { askForAccount, emailedLink, forgetRateLimits, newName, password, removeUser } from "./helpers";

const name = newName("links");

test.beforeAll(forgetRateLimits);
test.afterAll(() => removeUser(name));

test("a link in an email never signs in a browser that didn't ask for it", async ({ page, browser }) => {
  const elsewhere = await (await browser.newContext()).newPage();
  const email = await askForAccount(page, name);

  await test.step("the confirmation link asks for the password", async () => {
    await elsewhere.goto(await emailedLink(email));
    await expect(elsewhere.getByText("Your email is confirmed. Sign in to carry on.")).toBeVisible();
    await elsewhere.goto("/dashboard");
    await elsewhere.waitForURL(/\/login/);
  });

  await test.step("the password works", async () => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/onboarding/);
  });

  const ask = async () => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send the link" }).click();
    await expect(page.getByRole("heading", { name: "Link sent" })).toBeVisible();
    return emailedLink(email, "recovery");
  };
  const choose = async (where: typeof page, next: string) => {
    await expect(where.getByText(`For ${email}.`)).toBeVisible();
    await where.getByLabel("New password").fill(next);
    await where.getByRole("button", { name: "Save password" }).click();
  };

  await test.step("a reset link opened elsewhere changes the password and nothing more", async () => {
    await elsewhere.goto(await ask());
    await choose(elsewhere, "a-second-long-password");
    await expect(elsewhere.getByText("Your new password is saved. Sign in with it.")).toBeVisible();
    await elsewhere.goto("/reset-password");
    await expect(elsewhere.getByRole("heading", { name: "That link has expired" })).toBeVisible();
  });

  await test.step("a reset link opened where it was asked for signs in", async () => {
    // Emails are found newest first, so wait for the one that comes now.
    const before = await emailedLink(email, "recovery");
    await ask();
    let link = before;
    await expect(async () => {
      link = await emailedLink(email, "recovery");
      expect(link).not.toBe(before);
    }).toPass({ timeout: 15_000 });
    await page.goto(link);
    await choose(page, "a-third-long-password");
    await page.waitForURL(/\/onboarding|\/dashboard/);
  });
});
