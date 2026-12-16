import { describe, expect, it } from "vitest";
import { filterProducts, formatMoney } from "./catalog";

describe("catalog helpers", () => {
  it("filters products by category", () => {
    const snacks = filterProducts("snacks", "");
    expect(snacks).toHaveLength(2);
    expect(snacks.every((product) => product.category === "snacks")).toBe(true);
  });

  it("searches product names without case sensitivity", () => {
    expect(filterProducts("all", "CAFÉ").map((product) => product.id)).toEqual(["coffee"]);
  });

  it("formats prices in Moroccan dirhams", () => {
    expect(formatMoney(18)).toContain("18,00");
  });
});

