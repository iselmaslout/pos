export type Category = {
  id: string;
  label: string;
  icon: string;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  category: Category["id"];
  price: number;
  stock: number;
  unit: string;
  accent: string;
  emoji: string;
  image: string;
  imagePosition: string;
};

export const categories: Category[] = [
  { id: "all", label: "Tous", icon: "✦" },
  { id: "drinks", label: "Boissons", icon: "◉" },
  { id: "snacks", label: "Snacks", icon: "◇" },
  { id: "grocery", label: "Épicerie", icon: "▦" },
  { id: "home", label: "Hygiène & Maison", icon: "⌂" },
];

export const products: Product[] = [
  { id: "water", sku: "BOI-001", name: "Eau minérale 1 L", category: "drinks", price: 6, stock: 40, unit: "Unité", accent: "#dff3fb", emoji: "💧", image: "/products/water.png", imagePosition: "50% 46%" },
  { id: "juice", sku: "BOI-002", name: "Jus d'orange 1 L", category: "drinks", price: 14.4, stock: 25, unit: "Unité", accent: "#fff0d8", emoji: "🍊", image: "/products/drinks.png", imagePosition: "50% 50%" },
  { id: "coffee", sku: "BOI-003", name: "Café moulu 250 g", category: "drinks", price: 18, stock: 12, unit: "Paquet", accent: "#efe1d5", emoji: "☕", image: "/products/coffee.png", imagePosition: "50% 50%" },
  { id: "chips", sku: "SNA-001", name: "Chips salées 100 g", category: "snacks", price: 9.6, stock: 35, unit: "Paquet", accent: "#fff0b8", emoji: "🥔", image: "/products/snacks.png", imagePosition: "50% 18%" },
  { id: "chocolate", sku: "SNA-002", name: "Chocolat 100 g", category: "snacks", price: 15, stock: 20, unit: "Tablette", accent: "#ead7c8", emoji: "🍫", image: "/products/snacks.png", imagePosition: "50% 88%" },
  { id: "pasta", sku: "EPI-001", name: "Pâtes 500 g", category: "grocery", price: 13.2, stock: 50, unit: "Paquet", accent: "#fff0cd", emoji: "🍝", image: "/products/grocery.png", imagePosition: "5% 55%" },
  { id: "rice", sku: "EPI-002", name: "Riz 1 kg", category: "grocery", price: 21.6, stock: 40, unit: "Sac", accent: "#f1eadb", emoji: "🍚", image: "/products/grocery.png", imagePosition: "52% 50%" },
  { id: "soap", sku: "MAI-001", name: "Savon doux 100 g", category: "home", price: 3.6, stock: 23, unit: "Unité", accent: "#d9f4f0", emoji: "🧼", image: "/products/soap.png", imagePosition: "50% 54%" },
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

