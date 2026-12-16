import { expect, test } from "@playwright/test";

test("desktop POS keeps the catalogue and cart visible", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /Bonjour Ismail/ })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Navigation principale" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Panier/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Encaisser/ })).toBeEnabled();

  await page.screenshot({ path: "artifacts/desktop-pos.png", fullPage: true });
});

test("mobile POS exposes categories, search and bottom navigation", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  await page.goto("/");

  await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Navigation mobile" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Panier/ })).toBeVisible();

  await page.getByRole("button", { name: /Snacks/ }).click();
  await expect(page.getByText(/2\s+articles disponibles/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Chips salées/ })).toBeVisible();

  await page.getByRole("button", { name: /Chips salées/ }).click();
  await expect(page.getByRole("button", { name: /Panier/ })).toContainText("4");

  await page.screenshot({ path: "artifacts/mobile-pos.png", fullPage: true });
});

