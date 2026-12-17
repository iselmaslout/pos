import { expect, test } from "@playwright/test";

test("desktop POS keeps the catalogue and cart visible", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Nouvelle vente" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Navigation principale" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Commande/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Encaisser/ })).toBeEnabled();

  const productCard = page.getByRole("button", { name: "Ajouter Eau minérale 1 L" });
  const productCardBox = await productCard.boundingBox();
  const checkoutBox = await page.getByRole("button", { name: /Encaisser/ }).boundingBox();
  expect(productCardBox?.height).toBeGreaterThanOrEqual(240);
  expect(checkoutBox?.height).toBeGreaterThanOrEqual(56);

  await productCard.click();
  await expect(page.getByRole("heading", { name: /Commande 4/ })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Eau minérale 1 L ajouté");

  await page.getByRole("button", { name: "Tableau de bord" }).click();
  await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Performance du magasin" })).toBeVisible();
  await page.getByRole("button", { name: "Catalogue" }).click();
  await expect(page.getByRole("heading", { name: "Catalogue produits" })).toBeVisible();
  await page.getByRole("button", { name: "Clients" }).click();
  await expect(page.getByRole("heading", { name: "Fichier clients" })).toBeVisible();
  await page.getByRole("button", { name: "Point de vente" }).click();
  await expect(page.getByRole("heading", { name: "Nouvelle vente" })).toBeVisible();

  await page.getByRole("button", { name: /Client de passage/ }).click();
  await expect(page.getByRole("dialog", { name: "Choisir un client" })).toBeVisible();
  await page.getByRole("button", { name: /Sara El Amrani/ }).click();
  await expect(page.getByRole("button", { name: /Sara El Amrani/ })).toBeVisible();

  await page.getByRole("button", { name: /Encaisser/ }).click();
  await expect(page.getByRole("dialog", { name: "Encaisser la commande" })).toBeVisible();
  await page.getByRole("button", { name: "Carte" }).click();
  await page.getByRole("button", { name: /Confirmer/ }).click();

  const receipt = page.getByRole("dialog", { name: "Vente encaissée" });
  await expect(receipt).toBeVisible();
  await expect(receipt).toContainText("Total · Carte");
  await expect(receipt.getByRole("button", { name: "Imprimer le ticket" })).toBeVisible();
  await receipt.getByRole("button", { name: "Nouvelle vente" }).click();
  await expect(page.getByText("Votre panier est vide")).toBeVisible();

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

  await page.getByRole("button", { name: /Panier/ }).click();
  await expect(page.getByRole("button", { name: /Encaisser/ })).toBeVisible();
  await page.getByRole("button", { name: /Encaisser/ }).click();
  await expect(page.getByRole("dialog", { name: "Encaisser la commande" })).toBeVisible();
  await page.getByRole("button", { name: /Confirmer/ }).click();
  await expect(page.getByRole("dialog", { name: "Vente encaissée" })).toContainText("Total · Espèces");

  await page.screenshot({ path: "artifacts/mobile-pos.png", fullPage: true });
});

