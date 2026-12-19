import type { Category, Product } from "./catalog";

const API_PREFIX = "/erpnext";

export type PosBootstrap = {
  schema_version: number;
  csrf_token: string;
  profile: {
    name: string;
    company: string;
    warehouse: string;
    selling_price_list: string;
    currency: string;
    customer?: string | null;
    payment_methods: string[];
  };
  categories: Array<{
    id: string;
    name: string;
    parent?: string | null;
  }>;
  products: Array<{
    id: string;
    item_code: string;
    name: string;
    item_group: string;
    stock_uom: string;
    image?: string | null;
    price?: number | null;
    actual_qty: number;
    available_for_sale: boolean;
  }>;
};

export type PriceCartPayload = {
  pos_profile: string;
  customer?: string;
  items: Array<{ item_code: string; quantity: number }>;
};

export type PricedCart = {
  schema_version: number;
  company: string;
  customer: string;
  pos_profile: string;
  currency: string;
  net_total: number;
  tax_total: number;
  grand_total: number;
  payment_methods: string[];
  items: Array<{
    item_code: string;
    name: string;
    quantity: number;
    rate: number;
    amount: number;
  }>;
};

export type SubmitSalePayload = PriceCartPayload & {
  client_request_id: string;
  payment_method: string;
  expected_total: number;
};

export type SubmittedSale = {
  schema_version: number;
  invoice: string;
  docstatus: number;
  posting_date: string;
  customer: string;
  pos_profile: string;
  currency: string;
  grand_total: number;
  payment_method: string;
  items: Array<{
    item_code: string;
    name: string;
    quantity: number;
    rate: number;
    amount: number;
  }>;
  replayed: boolean;
};

type FrappeResponse<T> = {
  message: T;
};

type FrappeErrorBody = {
  exception?: string;
  message?: string;
  _server_messages?: string;
};

export class ErpnextApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: FrappeErrorBody,
  ) {
    super(message);
    this.name = "ErpnextApiError";
  }
}

export async function getPosBootstrap(signal?: AbortSignal): Promise<PosBootstrap> {
  const response = await request<FrappeResponse<PosBootstrap>>(
    "/api/method/atlas_pos.api.v1.bootstrap.get_pos_data",
    { method: "GET", signal },
  );
  return response.message;
}

export async function login(username: string, password: string): Promise<void> {
  const body = new URLSearchParams({ usr: username, pwd: password });
  await request<FrappeResponse<string>>("/api/method/login", {
    method: "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
}

export async function priceCart(
  payload: PriceCartPayload,
  csrfToken: string,
): Promise<PricedCart> {
  const response = await request<FrappeResponse<PricedCart>>(
    "/api/method/atlas_pos.api.v1.checkout.price_cart",
    {
      method: "POST",
      body: JSON.stringify({ payload }),
      headers: {
        "Content-Type": "application/json",
        "X-Frappe-CSRF-Token": csrfToken,
      },
    },
  );
  return response.message;
}

export async function submitCheckout(
  payload: SubmitSalePayload,
  csrfToken: string,
): Promise<SubmittedSale> {
  const response = await request<FrappeResponse<SubmittedSale>>(
    "/api/method/atlas_pos.api.v1.checkout.submit_checkout",
    {
      method: "POST",
      body: JSON.stringify({ payload }),
      headers: {
        "Content-Type": "application/json",
        "X-Frappe-CSRF-Token": csrfToken,
      },
    },
  );
  return response.message;
}

export function isAuthenticationError(error: unknown): boolean {
  if (!(error instanceof ErpnextApiError)) return false;
  if (error.status === 401) return true;
  const details = `${error.message} ${error.body?._server_messages ?? ""}`.toLowerCase();
  return error.status === 403 && (
    details.includes("login to access") ||
    details.includes("not whitelisted") ||
    details.includes("authentication")
  );
}

export function mapBootstrapToCatalog(bootstrap: PosBootstrap): {
  categories: Category[];
  products: Product[];
} {
  const categories: Category[] = [
    { id: "all", label: "Tous", icon: "✦" },
    ...bootstrap.categories.map((category) => ({
      id: category.id,
      label: category.name,
      icon: "▦",
    })),
  ];

  const products = bootstrap.products
    .filter((product) => product.available_for_sale && product.price != null)
    .map((product, index): Product => ({
      id: product.id,
      sku: product.item_code,
      name: product.name,
      category: product.item_group,
      price: Number(product.price),
      stock: Number(product.actual_qty),
      unit: product.stock_uom,
      accent: productAccents[index % productAccents.length],
      emoji: "▪",
      image: normalizeImage(product.image, product.item_group),
      imagePosition: "50% 50%",
    }));

  return { categories, products };
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${API_PREFIX}${path}`, {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...init.headers,
    },
  });

  const body = await response.json().catch(() => ({})) as T & FrappeErrorBody;
  if (!response.ok) {
    const message = extractServerMessage(body) ?? `ERPNext request failed (${response.status})`;
    throw new ErpnextApiError(message, response.status, body);
  }
  return body;
}

function extractServerMessage(body: FrappeErrorBody): string | undefined {
  if (body._server_messages) {
    try {
      const messages = JSON.parse(body._server_messages) as string[];
      const first = messages[0] ? JSON.parse(messages[0]) as { message?: string } : null;
      if (first?.message) return first.message;
    } catch {
      // Fall through to the standard Frappe error fields.
    }
  }
  return body.message ?? body.exception;
}

function normalizeImage(image: string | null | undefined, itemGroup: string): string {
  if (image?.startsWith("/")) return `${API_PREFIX}${image}`;
  if (image) return image;

  const fallbackImages: Record<string, string> = {
    Boissons: "/products/drinks.png",
    Snacks: "/products/snacks.png",
    "Épicerie": "/products/grocery.png",
    "Hygiène": "/products/soap.png",
    Maison: "/products/home.png",
  };
  return fallbackImages[itemGroup] ?? "/products/grocery.png";
}

const productAccents = ["#dff3fb", "#fff0b8", "#f1eadb", "#d9f4f0", "#e8f4fb"];
