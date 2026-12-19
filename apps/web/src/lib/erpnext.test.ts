import { afterEach, describe, expect, it, vi } from "vitest";
import { ErpnextApiError, isAuthenticationError, mapBootstrapToCatalog, priceCart, submitCheckout, type PosBootstrap } from "./erpnext";

const bootstrap: PosBootstrap = {
  schema_version: 1,
  csrf_token: "csrf-test",
  profile: {
    name: "Main POS",
    company: "M3alam Store",
    warehouse: "Main Store - MS",
    selling_price_list: "Standard Selling",
    currency: "MAD",
    payment_methods: ["Cash"],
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
  afterEach(() => vi.unstubAllGlobals());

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

  it("prices a cart through ERPNext before submission", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      message: {
        schema_version: 1,
        company: "M3alam Store",
        customer: "Walk-in Customer",
        pos_profile: "Main POS",
        currency: "MAD",
        net_total: 19,
        tax_total: 0,
        grand_total: 19,
        payment_methods: ["Cash"],
        items: [],
      },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const quote = await priceCart({
      pos_profile: "Main POS",
      customer: "Walk-in Customer",
      items: [{ item_code: "QA-DEMO-001", quantity: 2 }],
    }, "csrf-test");

    expect(quote.grand_total).toBe(19);
    expect(fetchMock).toHaveBeenCalledWith(
      "/erpnext/api/method/atlas_pos.api.v1.checkout.price_cart",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("submits checkout with the CSRF token and a stable request id", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      message: {
        schema_version: 1,
        invoice: "ACC-PINV-2026-00001",
        docstatus: 1,
        posting_date: "2026-12-18",
        customer: "Walk-in Customer",
        pos_profile: "Main POS",
        currency: "MAD",
        grand_total: 19,
        payment_method: "Cash",
        items: [],
        replayed: false,
      },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await submitCheckout({
      client_request_id: "atlas-12345678",
      pos_profile: "Main POS",
      customer: "Walk-in Customer",
      payment_method: "Cash",
      expected_total: 19,
      items: [{ item_code: "QA-DEMO-001", quantity: 2 }],
    }, "csrf-test");

    expect(fetchMock).toHaveBeenCalledWith(
      "/erpnext/api/method/atlas_pos.api.v1.checkout.submit_checkout",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "X-Frappe-CSRF-Token": "csrf-test" }),
      }),
    );
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(request.body))).toEqual({
      payload: expect.objectContaining({
        items: [{ item_code: "QA-DEMO-001", quantity: 2 }],
      }),
    });
  });
});
