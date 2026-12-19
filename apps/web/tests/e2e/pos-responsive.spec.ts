import { expect, test, type Page } from "@playwright/test";
import { categories, products } from "../../src/lib/catalog";

async function mockErpnextCatalogue(page: Page) {
  await page.route("**/erpnext/api/method/atlas_pos.api.v1.bootstrap.get_pos_data", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: {
          schema_version: 1,
          csrf_token: "csrf-e2e",
          profile: {
            name: "Main POS",
            company: "M3alam Store",
            warehouse: "Main Store - MS",
            selling_price_list: "Standard Selling",
            currency: "MAD",
            customer: "Client de passage",
            payment_methods: ["Cash", "Card"],
          },
          categories: categories.filter((category) => category.id !== "all").map((category) => ({
            id: category.id,
            name: category.label,
          })),
          products: products.map((product) => ({
            id: product.id,
            item_code: product.sku,
            name: product.name,
            item_group: product.category,
            stock_uom: product.unit,
            image: product.image,
            price: product.price,
            actual_qty: product.stock,
            available_for_sale: true,
          })),
        },
      }),
    });
  });

  await page.route("**/erpnext/api/method/atlas_pos.api.v1.checkout.price_cart", async (route) => {
    const request = route.request().postDataJSON() as {
      payload: {
        customer: string;
        items: Array<{ item_code: string; quantity: number }>;
      };
    };
    const soldItems = request.payload.items.map((line) => {
      const product = products.find((candidate) => candidate.sku === line.item_code)!;
      return {
        item_code: product.sku,
        name: product.name,
        quantity: line.quantity,
        rate: product.price,
        amount: product.price * line.quantity,
      };
    });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: {
          schema_version: 1,
          company: "M3alam Store",
          customer: request.payload.customer,
          pos_profile: "Main POS",
          currency: "MAD",
          net_total: soldItems.reduce((total, item) => total + item.amount, 0),
          tax_total: 0,
          grand_total: soldItems.reduce((total, item) => total + item.amount, 0),
          payment_methods: ["Cash", "Card"],
          items: soldItems,
        },
      }),
    });
  });

  await page.route("**/erpnext/api/method/atlas_pos.api.v1.checkout.submit_checkout", async (route) => {
    const request = route.request().postDataJSON() as {
      payload: {
        customer: string;
        payment_method: string;
        items: Array<{ item_code: string; quantity: number }>;
      };
    };
    const soldItems = request.payload.items.map((line) => {
      const product = products.find((candidate) => candidate.sku === line.item_code)!;
      return {
        item_code: product.sku,
        name: product.name,
        quantity: line.quantity,
        rate: product.price,
        amount: product.price * line.quantity,
      };
    });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: {
          schema_version: 1,
          invoice: "ACC-PINV-E2E-00001",
          docstatus: 1,
          posting_date: "2026-12-18",
          customer: request.payload.customer,
          pos_profile: "Main POS",
          currency: "MAD",
          grand_total: soldItems.reduce((total, item) => total + item.amount, 0),
          payment_method: request.payload.payment_method,
          items: soldItems,
          replayed: false,
        },
      }),
    });
  });
}

test("desktop POS follows category, order and payment workflow", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await mockErpnextCatalogue(page);
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Nouvelle vente" })).toBeVisible();
  const toolbar = page.getByRole("navigation", { name: "Barre d’actions" });
  await expect(toolbar).toBeVisible();
  const order = page.getByRole("complementary", { name: "Commande" });
  await expect(order).toBeVisible();
  await expect(order.getByText("Aucun article")).toBeVisible();
  await expect(toolbar.getByRole("button", { name: /F10 Paiement/ })).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Parcourir les catégories" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ouvrir / })).toHaveCount(8);

  await page.getByRole("button", { name: "Ouvrir Boissons", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Boissons" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Retour aux catégories/ })).toBeVisible();

  const browse = page.getByTestId("browse-panel");
  const ltrOrderBox = await order.boundingBox();
  const ltrBrowseBox = await browse.boundingBox();
  expect(ltrOrderBox?.x).toBeLessThan(ltrBrowseBox?.x ?? 0);

  await toolbar.getByRole("button", { name: /Menu/ }).click();
  const sidebar = page.getByRole("navigation", { name: "Menu principal" });
  await expect(sidebar).toBeVisible();
  expect((await sidebar.boundingBox())?.x).toBeLessThanOrEqual(1);
  await expect(sidebar.getByRole("button", { name: /^LTR/ })).toHaveAttribute("aria-pressed", "true");
  await sidebar.getByRole("button", { name: /^RTL/ }).click();
  await expect(page.locator("main")).toHaveAttribute("dir", "rtl");
  await expect(sidebar.getByRole("button", { name: /^RTL/ })).toHaveAttribute("aria-pressed", "true");
  expect(await browse.evaluate((element) => window.getComputedStyle(element).direction)).toBe("ltr");
  expect(await browse.evaluate((element) => window.getComputedStyle(element).textAlign)).toBe("left");
  expect(await page.getByRole("heading", { name: "Boissons" }).evaluate(
    (element) => window.getComputedStyle(element).unicodeBidi,
  )).toBe("plaintext");
  const rtlOrderBox = await order.boundingBox();
  const rtlBrowseBox = await browse.boundingBox();
  expect(rtlOrderBox?.x).toBeGreaterThan(rtlBrowseBox?.x ?? 0);
  await expect(page.getByRole("status")).toContainText("Affichage droite à gauche activé");

  await sidebar.getByRole("button", { name: /^LTR/ }).click();
  await expect(page.locator("main")).toHaveAttribute("dir", "ltr");
  await expect(sidebar.getByRole("button", { name: /^LTR/ })).toHaveAttribute("aria-pressed", "true");
  expect(await browse.evaluate((element) => window.getComputedStyle(element).textAlign)).toBe("left");
  expect((await sidebar.boundingBox())?.x).toBeLessThanOrEqual(1);
  await sidebar.getByRole("button", { name: "Fermer la barre latérale" }).click();
  await expect(page.getByRole("status")).toBeHidden();

  const product = page.getByRole("button", { name: "Ajouter Eau minérale 1 L" });
  const productBox = await product.boundingBox();
  expect(productBox?.height).toBeGreaterThanOrEqual(240);
  await product.click();

  await expect(page.getByRole("status")).toContainText("Eau minérale 1 L ajouté");
  await expect(toolbar.getByRole("button", { name: /F10 Paiement/ })).toBeEnabled();
  await expect(order.getByRole("button", { name: /Eau minérale 1 L/ }).first()).toBeVisible();

  await order.getByRole("button", { name: "Quantité +1" }).click();
  await expect(order.getByRole("button", { name: /Eau minérale 1 L/ }).first()).toContainText("2");

  await toolbar.getByRole("button", { name: /Transférer/ }).click();
  await expect(page.getByRole("status")).toContainText("Transfert de ticket prêt");
  await toolbar.getByRole("button", { name: /F9 Enregistrer/ }).click();
  await expect(order.getByRole("button", { name: /Déverrouiller/ })).toBeVisible();
  await order.getByRole("button", { name: /Déverrouiller/ }).click();

  await page.getByRole("button", { name: /Menu/ }).click();
  await page.getByRole("button", { name: /Tableau de bord/ }).click();
  await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();
  await page.getByRole("button", { name: /Menu/ }).click();
  await page.getByRole("button", { name: /Point de vente/ }).click();

  await page.keyboard.press("F10");
  await expect(page.getByRole("dialog", { name: "Encaisser la commande" })).toBeVisible();
  await page.getByRole("button", { name: "Carte" }).click();
  await page.getByRole("button", { name: /Confirmer/ }).click();

  const receipt = page.getByRole("dialog", { name: "Vente encaissée" });
  await expect(receipt).toBeVisible();
  await expect(receipt).toContainText("Total · Carte");
  await expect(receipt.getByRole("button", { name: "Imprimer le ticket" })).toBeVisible();
  await receipt.getByRole("button", { name: "Nouvelle vente" }).click();
  await expect(order.getByText("Aucun article")).toBeVisible();

  await page.screenshot({ path: "artifacts/desktop-pos.png", fullPage: true });
});

test("mobile POS keeps the reference workflow touch friendly", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  await mockErpnextCatalogue(page);
  await page.goto("/");

  const toolbar = page.getByRole("navigation", { name: "Barre d’actions" });
  await expect(toolbar).toBeVisible();
  await expect(toolbar.getByRole("button")).toHaveCount(4);
  await expect(page.getByRole("button", { name: /Panier 0 articles/ })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Commande" })).toBeHidden();
  await expect(page.getByRole("button", { name: /^Ouvrir / })).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );

  await page.getByRole("button", { name: /Menu/ }).click();
  const sidebar = page.getByRole("navigation", { name: "Menu principal" });
  await expect(sidebar).toBeVisible();
  const registerActions = sidebar.getByRole("region", { name: "ACTIONS DE CAISSE" });
  await expect(registerActions).toBeVisible();
  await expect(registerActions.getByRole("button")).toHaveCount(9);
  await expect(registerActions.getByRole("button", { name: /F10 Paiement/ })).toBeDisabled();
  expect((await sidebar.boundingBox())?.x).toBeLessThanOrEqual(1);
  await sidebar.getByRole("button", { name: /^RTL/ }).click();
  await expect(page.locator("main")).toHaveAttribute("dir", "rtl");
  expect((await sidebar.boundingBox())?.x).toBeLessThanOrEqual(1);
  await sidebar.getByRole("button", { name: "Fermer la barre latérale" }).click();

  await page.getByRole("button", { name: "Ouvrir Snacks" }).click();
  await expect(page.getByRole("heading", { name: "Snacks" })).toBeVisible();
  await page.getByRole("button", { name: "Ajouter Chips salées 100 g" }).click();
  await expect(page.getByRole("button", { name: /Panier 1 articles/ })).toBeVisible();

  await page.getByRole("button", { name: /Panier 1 articles/ }).click();
  const order = page.getByRole("complementary", { name: "Commande" });
  await expect(order).toBeVisible();
  await expect(order.getByRole("button", { name: /Chips salées 100 g/ }).first()).toBeVisible();
  await order.getByRole("button", { name: /F10 Paiement/ }).click();
  await expect(page.getByRole("dialog", { name: "Encaisser la commande" })).toBeVisible();
  await page.getByRole("button", { name: /Confirmer/ }).click();
  await expect(page.getByRole("dialog", { name: "Vente encaissée" })).toContainText("Total · Espèces");

  await page.screenshot({ path: "artifacts/mobile-pos.png", fullPage: true });
});
