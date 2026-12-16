export type Category = {
  id: string;
  label: string;
  icon: string;
};

export type Product = {
  id: string;
  name: string;
  category: Category["id"];
  price: number;
  stock: number;
  unit: string;
  accent: string;
  emoji: string;
};

export const categories: Category[] = [
  { id: "all", label: "Tous", icon: "✦" },
  { id: "drinks", label: "Boissons", icon: "◉" },
  { id: "snacks", label: "Snacks", icon: "◇" },
  { id: "grocery", label: "Épicerie", icon: "▦" },
  { id: "home", label: "Hygiène & Maison", icon: "⌂" },
];

export const products: Product[] = [
  { id: "water", name: "Eau minérale 1 L", category: "drinks", price: 6, stock: 40, unit: "Unité", accent: "#b8e6f5", emoji: "💧" },
  { id: "juice", name: "Jus d'orange 1 L", category: "drinks", price: 14.4, stock: 25, unit: "Unité", accent: "#ffd8a8", emoji: "🍊" },
  { id: "coffee", name: "Café moulu 250 g", category: "drinks", price: 18, stock: 12, unit: "Paquet", accent: "#dbc0a8", emoji: "☕" },
  { id: "chips", name: "Chips salées 100 g", category: "snacks", price: 9.6, stock: 35, unit: "Paquet", accent: "#ffe48f", emoji: "🥔" },
  { id: "chocolate", name: "Chocolat 100 g", category: "snacks", price: 15, stock: 20, unit: "Tablette", accent: "#d8b49a", emoji: "🍫" },
  { id: "pasta", name: "Pâtes 500 g", category: "grocery", price: 13.2, stock: 50, unit: "Paquet", accent: "#ffe2a8", emoji: "🍝" },
  { id: "rice", name: "Riz 1 kg", category: "grocery", price: 21.6, stock: 40, unit: "Sac", accent: "#e8dfc9", emoji: "🍚" },
  { id: "soap", name: "Savon doux 100 g", category: "home", price: 3.6, stock: 23, unit: "Unité", accent: "#bde8e4", emoji: "🧼" },
];

export function filterProducts(category: string, query: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase("fr");

  return products.filter((product) => {
    const matchesCategory = category === "all" || product.category === category;
    const matchesQuery = !normalizedQuery || product.name.toLocaleLowerCase("fr").includes(normalizedQuery);
    return matchesCategory && matchesQuery;
  });
}

export function formatMoney(value: number) {
  return new Intl.NumberFormat("fr-MA", {
    style: "currency",
    currency: "MAD",
    minimumFractionDigits: 2,
  }).format(value);
}

