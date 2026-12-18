import { describe, expect, it } from "vitest";
import { ErpnextApiError, isAuthenticationError, mapBootstrapToCatalog, type PosBootstrap } from "./erpnext";

const bootstrap: PosBootstrap = {
  schema_version: 1,
  profile: {
    name: "Main POS",
    company: "M3alam Store",
    warehouse: "Main Store - MS",
    selling_price_list: "Standard Selling",
    currency: "MAD",
  },
  categories: [{ id: "Snacks", name: "Snacks", parent: "All Item Groups" }],
  products: [
    {
      id: "QA-DEMO-004",
      item_code: "QA-DEMO-004",
      name: "Chips salées 100 g",
      item_group: "Snacks",
      stock_uom: "Nos",
      price: 8,
      actual_qty: 35,
      available_for_sale: true,
    },
  ],
};

describe("ERPNext catalogue adapter", () => {
  it("maps the versioned bootstrap response into POS products", () => {
    const catalog = mapBootstrapToCatalog(bootstrap);
    expect(catalog.categories.map((category) => category.id)).toEqual(["all", "Snacks"]);
    expect(catalog.products[0]).toMatchObject({
      id: "QA-DEMO-004",
      sku: "QA-DEMO-004",
      price: 8,
      stock: 35,
    });
  });

  it("recognizes the guest response returned by Frappe", () => {
    const error = new ErpnextApiError("PermissionError", 403, {
      _server_messages: "Login to access; function is not whitelisted",
    });
    expect(isAuthenticationError(error)).toBe(true);
  });
});
