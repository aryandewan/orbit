import { expect, test } from "@playwright/test";

const early = [
  { path: "/login?problem=link", fields: { Email: "early@example.com", Password: "typed-early" }, button: "Sign in", then: "That link has expired" },
  { path: "/signup?u=early-bird-77", fields: { Email: "early@example.com", Password: "typed-early-1" }, button: "Create my page", then: "early-bird-77 is free." },
];

for (const { path, fields, button, then } of early) {
  test(`${path.split("?")[0]} keeps what was typed before the scripts arrived`, async ({ page }) => {
    let arrive = () => {};
    const scripts = new Promise<void>((resolve) => (arrive = resolve));
    await page.route(/\/_next\/.*\.js/, async (route) => {
      await scripts;
      await route.continue();
    });
    await page.goto(path, { waitUntil: "commit" });
    for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value);
    arrive();

    await expect(page.getByText(then)).toBeVisible();
    for (const [label, value] of Object.entries(fields)) await expect(page.getByLabel(label, { exact: true })).toHaveValue(value);
    await expect(page.getByRole("button", { name: button })).toBeEnabled();
  });
}
